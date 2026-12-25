// Muri for Windows: the 3D room *is* your desktop. No Lively.
// - Desktop mode (default): the room lives inside the Windows desktop, where the icons were. Win+D shows it,
//   it has no taskbar button, and your Desktop files are in the room's Desktop drawer.
//   Window mode: a normal full-screen window, if you ever prefer that.
// - Ctrl+Alt+Space shows the desktop (the room) / brings your windows back.
// - Ctrl+Alt+K finds any app, file or project, and Ctrl+Alt+N saves a thought, in a small window over whatever you're doing.
// - Opens real folders, files, apps and links; watches Downloads; starts with Windows; tray icon.
const { app, Notification, BrowserWindow, protocol, net, shell, ipcMain, globalShortcut, Tray, Menu, nativeImage, dialog, screen, safeStorage, clipboard, session, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { spawn } = require('child_process');
const makePc = require('./pc.cjs'); const makeBrief = require('./brief.cjs'); const activity = require('./activity.cjs'); const makeBooks = require('./books.cjs'); const makeDesk = require('./desk.cjs'); const PKG = require('./package.json');

const ROOT = path.join(__dirname, 'room');
const ICON = path.join(__dirname, 'icon.ico');
const IS_WIN = process.platform === 'win32';
const LINUX_DESK = process.platform === 'linux' && process.env.MURI_SESSION === '1'; // started by the Linux login session (linux/): labwc keeps the room under every window
if (!IS_WIN) process.env.USERPROFILE = process.env.USERPROFILE || process.env.HOME || '';
protocol.registerSchemesAsPrivileged([{ scheme: 'room', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.setAppUserModelId('Muri.Desktop');
app.setPath('userData', path.join(app.getPath('appData'), 'Muri'));
// Inside the desktop, Windows would report the room as "covered" and Chromium would stop drawing it.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

if (!app.requestSingleInstanceLock()) { app.quit(); return; } // a second start only wakes the first one (see second-instance)

/* ---------- settings (%APPDATA%\Muri\config.json; the ingest key is encrypted with Windows DPAPI) ---------- */
const CFG = path.join(app.getPath('userData'), 'config.json');
const KEYS = require('./keys.cjs'), MEMORY = require('./memory.cjs'), MODES = require('./modes.cjs');
const DEF = { desktopMode: true, startAtLogin: true, hotkey: 'Control+Alt+Space', findKey: 'Control+Alt+K', noteKey: 'Control+Alt+N', watchDownloads: true, hideOnLaunch: false, ingestKeyEnc: '', ingestUrl: '', shortcutMade: false, linePics: true, lookForUpdates: true, softGL: false, ...KEYS.DEF, ...(require('./package.json').muri?.keys || {}), nap: false, ...(require('./package.json').muri?.memory || {}) };
let cfg = { ...DEF };
try { cfg = { ...DEF, ...JSON.parse(fs.readFileSync(CFG, 'utf8')) }; } catch (e) { /* first run */ }
if (cfg.softGL) { app.commandLine.appendSwitch('use-angle', 'swiftshader'); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); } // no working graphics driver: draw the blueprint room on the processor
if (cfg.mode === 'saver') app.commandLine.appendSwitch('force_low_power_gpu'); else if (cfg.mode === 'full') app.commandLine.appendSwitch('force_high_performance_gpu'); // which graphics chip draws Muri is decided once, at the start
const saveCfg = () => { try { fs.mkdirSync(path.dirname(CFG), { recursive: true }); fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2)); } catch (e) { console.error(e); } };
function ingestKey() { if (!cfg.ingestKeyEnc) return ''; try { return safeStorage.decryptString(Buffer.from(cfg.ingestKeyEnc, 'base64')); } catch (e) { return ''; } }
const books = makeBooks({ cfg: () => cfg, save: () => saveCfg() });
const publicCfg = () => ({ desktopMode: cfg.desktopMode, attached, startAtLogin: cfg.startAtLogin, hotkey: cfg.hotkey, findKey: cfg.findKey, noteKey: cfg.noteKey, ...(IS_WIN ? Object.fromEntries(KEYS.ALL.map((k) => [k, cfg[k]])) : {}), keysState: keys?.state() || 'off', watchDownloads: cfg.watchDownloads, indexed: pc?.stat.n || 0, hideOnLaunch: cfg.hideOnLaunch, linePics: cfg.linePics !== false, lookForUpdates: cfg.lookForUpdates !== false, softGL: !!cfg.softGL, nap: !!cfg.nap, mode: cfg.mode || 'day', briefDir: brief?.dir() || '', booksDir: books.dir(), hasIngestKey: !!cfg.ingestKeyEnc, ingestKey: '', version: app.getVersion(), desktopDir: app.getPath('desktop') });

let win = null, tray = null, hotkeyError = '', quitting = false, attached = false, pc = null, brief = null, quick = null, roomUp = false, desk = null, keys = null, memory = null, modes = null, still = cfg.mode === 'saver', wantQuick = false, sayN = 0; const waiting = [], started = { room: 0 };

/* ---------- desktop helper (PowerShell, kept running; see desk-helper.ps1) ---------- */
let helper = null, helperBuf = '', helperQ = [], helperReady = null;
function startHelper() {
  if (!IS_WIN || helper) return helperReady;
  helper = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'desk-helper.ps1')], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  let resolveReady; helperReady = new Promise((r) => { resolveReady = r; });
  helper.stdout.on('data', (d) => {
    helperBuf += d.toString();
    let i; while ((i = helperBuf.indexOf('\n')) >= 0) {
      const line = helperBuf.slice(0, i).trim(); helperBuf = helperBuf.slice(i + 1);
      if (line === 'ready') { resolveReady(true); continue; }
      const q = helperQ.shift(); if (q) q(line);
    }
  });
  helper.stderr.on('data', (d) => console.error('helper:', d.toString()));
  helper.on('exit', () => { helper = null; helperQ.splice(0).forEach((q) => q('error helper-exited')); resolveReady(false); });
  setTimeout(() => resolveReady(false), 15000);
  return helperReady;
}
async function ask(cmd) {
  if (!(await startHelper()) || !helper) return 'error helper';
  return new Promise((res) => { helperQ.push(res); helper.stdin.write(cmd + '\n'); setTimeout(() => res('error timeout'), 8000); });
}
const hwnd = () => { const b = win.getNativeWindowHandle(); return (b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0))).toString(); };
async function attach() {
  if (!IS_WIN || !cfg.desktopMode || !win) return false;
  for (let i = 0; i < 10; i++) { // explorer may still be starting (login, or after it restarts)
    const r = await ask('attach ' + hwnd());
    if (r.startsWith('ok')) { attached = true; return true; }
    console.error('attach:', r); await new Promise((s) => setTimeout(s, 1500));
  }
  attached = false; return false;
}

const shortcuts = () => [cfg.hotkey, cfg.findKey, cfg.noteKey].filter(Boolean);

/* ---------- the window ---------- */
function bounds() { return screen.getPrimaryDisplay().workArea; }
function createWindow() {
  attached = false;
  const desk = (IS_WIN && cfg.desktopMode) || LINUX_DESK;
  win = new BrowserWindow({
    ...bounds(), frame: false, show: false, skipTaskbar: desk, resizable: false, maximizable: false, minimizable: !desk, fullscreenable: false, thickFrame: !desk,
    hasShadow: !LINUX_DESK, roundedCorners: !LINUX_DESK, backgroundColor: '#e9ece9', title: 'Muri', icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: !desk, spellcheck: false },
  });
  const me = win;
  me.loadURL('room://app/' + (still ? 'still.html' : 'index.html'));
  me.once('ready-to-show', async () => {
    me.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
    if (LINUX_DESK) { attached = true; me.show(); }
    else if (desk) { me.showInactive(); if (!(await attach())) { me.setSkipTaskbar(false); me.setMinimizable(true); send('room:toast', { t: 'Running as a window', s: 'Could not join the Windows desktop. Your room still works.' }); } }
    else me.show();
  });
  me.on('close', (e) => { if (!quitting) { e.preventDefault(); if (!attached) me.minimize(); } }); // Alt+F4 never kills your desktop
  me.on('closed', () => { if (win !== me) return; win = null; attached = false; if (!quitting) setTimeout(createWindow, 2500); }); // e.g. Windows Explorer restarted
  win.on('show', () => send('room:show')); win.on('restore', () => send('room:show'));
  guard(win);
  win.webContents.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) roomUp = false; });
  win.webContents.on('render-process-gone', () => setTimeout(() => win && !win.isDestroyed() && win.reload(), 1000));
}
const send = (ch, d) => { if (win && !win.isDestroyed()) win.webContents.send(ch, d); };
let resting = false, askingRest = false; // while a program fills the screen, the room behind it stops drawing
let restN = 0, coveredAt = 0;
setInterval(async () => { if (askingRest || (cfg.mode === 'saver' && ++restN % 2)) return; let r = false; if (attached && IS_WIN && win) { askingRest = true; r = (await ask('over ' + hwnd())) === 'yes'; askingRest = false; } if (cfg.mode === 'saver' && !still && r) { if (!coveredAt) coveredAt = Date.now(); else if (Date.now() - coveredAt > 60000) goStill(); } else coveredAt = 0; if (r !== resting) { resting = r; send('room:rest', r); if (!r) desk?.look(); } }, 2500).unref?.();
function refit() { if (!win) return; if (LINUX_DESK) win.setBounds(bounds()); else if (attached) ask('fit ' + hwnd()); else win.setBounds(bounds()); }
function bringForward() {
  if (!win || LINUX_DESK) return; // on Linux, Super+D shows the room
  if (attached) { ask('show ' + hwnd()); setTimeout(() => { if (win) { win.focus(); win.webContents.focus(); } }, 250); return; }
  if (win.isMinimized()) win.restore(); win.show(); win.focus();
}
function toggle() {
  if (!win || LINUX_DESK) return;
  if (attached) return void ask('toggle'); // like Win+D: show the room, press again to bring your windows back
  if (win.isVisible() && win.isFocused() && !win.isMinimized()) win.minimize(); else bringForward();
}
function setDesktopMode(on) {
  if (!!on === cfg.desktopMode) return;
  cfg.desktopMode = !!on; saveCfg();
  if (win) { const old = win; win = null; old.destroy(); createWindow(); }
  makeTray();
}

function registerHotkeys() {
  globalShortcut.unregisterAll(); const bad = [];
  for (const [k, fn] of [[cfg.hotkey, toggle], [cfg.findKey, () => openQuick('find')], [cfg.noteKey, () => openQuick('note')], ...(keys?.shortcuts() || [])]) { if (!k) continue; try { if (!globalShortcut.register(k, fn)) bad.push(k + ' is taken by another app'); } catch (e) { bad.push(k + ' isn’t a valid shortcut'); } }
  hotkeyError = bad.length ? bad.join('. ') + '.' : '';
}

/* ---------- the small window: find anything, or save a thought, over whatever you're doing ---------- */
const QW = 680; let quickMode = 'find';
function makeQuick() {
  quick = new BrowserWindow({ width: QW, height: 420, show: false, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, title: 'Muri search', icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
  quick.setAlwaysOnTop(true, 'pop-up-menu'); quick.loadURL('room://app/quick.html'); quick.on('blur', () => hideQuick()); quick.on('closed', () => { quick = null; });
  quick.on('close', (e) => { if (!quitting) { e.preventDefault(); hideQuick(); } }); guard(quick);
}
function openQuick(mode) {
  if (!quick) makeQuick(); if (quick.isVisible() && quickMode === mode) return hideQuick(); quickMode = mode; wantQuick = true;
  const show = () => { if (!wantQuick || !quick) return; const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea; quick.setBounds({ x: Math.round(d.x + (d.width - QW) / 2), y: Math.round(d.y + d.height * 0.16), width: QW, height: Math.min(560, d.height - 80) }); quick.webContents.send('quick:open', mode); quick.show(); quick.focus(); };
  if (quick.webContents.isLoading()) quick.webContents.once('did-finish-load', show); else show();
}
function hideQuick() { wantQuick = false; sayN++; if (quick && quick.isVisible()) quick.hide(); }
async function say() { if (!IS_WIN) return { ok: false }; if (!quick || !quick.isVisible()) { openQuick('note'); const n = ++sayN; await new Promise((r) => setTimeout(r, 420)); if (n !== sayN || !quick?.isVisible()) return { ok: false }; } const r = await ask('dictate'); return { ok: r === 'ok' }; }
// what the Windows key and the Copilot key can do
const goIn = (a) => { hideQuick(); setTimeout(bringForward, 60); toRoom({ cmd: 'act', act: a }); };
const KEY_DOES = { find: () => openQuick('find'), note: () => openQuick('note'), say: () => { const open = quick?.isVisible(); hideQuick(); if (!open || quickMode !== 'note') say(); }, apps: () => goIn(['apps']), room: () => { hideQuick(); setTimeout(toggle, 40); }, pet: () => goIn(['pet']), claude: () => { hideQuick(); openTarget('https://claude.ai/new'); } };
/* ---------- saver: the room is a still picture until you want it ---------- */
const STILL = () => path.join(app.getPath('userData'), 'still.jpg');
async function picture() { if (still || !win || win.isDestroyed()) return; try { await Promise.race([win.webContents.executeJavaScript("document.body.classList.add('pic'); new Promise((r) => setTimeout(r, 150))"), new Promise((r) => setTimeout(r, 1500))]); const i = await Promise.race([win.webContents.capturePage(), new Promise((r) => setTimeout(r, 2500, null))]); if (i && !i.isEmpty()) fs.writeFileSync(STILL(), i.toJPEG(82)); } catch (e) { /* the last picture, or a plain wall */ } }
async function goStill() { if (still || !win) return; await picture(); still = true; roomUp = false; coveredAt = 0; win.loadURL('room://app/still.html'); }
function wakeRoom() { if (!still || !win) return { ok: true }; still = false; roomUp = false; win.loadURL('room://app/index.html'); return { ok: true }; }
async function quit() { if (quitting) return; if (modes && modes.mode() !== 'day') await Promise.race([modes.leave().catch(() => {}), new Promise((r) => setTimeout(r, 6000))]); app.quit(); } // Windows goes back to how it was before Muri goes
function toRoom(d) { if (still && d?.cmd === 'act') wakeRoom(); if (roomUp) send('room:cmd', d); else { waiting.push(d); if (waiting.length > 50) waiting.shift(); } }
function guard(w) { // pages inside Muri never navigate away or open windows by themselves
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('room://app/')) { e.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url); } });
}
function applyLogin() { if (!IS_WIN) return; app.setLoginItemSettings({ openAtLogin: !!cfg.startAtLogin, path: process.execPath, args: [app.getAppPath()] }); }
function makeShortcut() { // Muri in the Start menu and on the Desktop, with its own picture; once, so one you remove stays removed
  if (cfg.shortcutMade === 'Muri 2' || !IS_WIN) return;
  const dir = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'), o = { target: process.execPath, args: `"${app.getAppPath()}"`, cwd: app.getAppPath(), icon: ICON, iconIndex: 0, description: 'Your 3D room desktop', appUserModelId: 'Muri.Desktop' };
  try { for (const lnk of [path.join(dir, 'Muri.lnk'), path.join(app.getPath('desktop'), 'Muri.lnk')]) shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? 'replace' : 'create', o); cfg.shortcutMade = 'Muri 2'; saveCfg(); } catch (e) { /* not fatal */ }
}
function makeTray() {
  if (!tray) { tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'tray.png')).resize({ width: 16, height: 16, quality: 'best' })); tray.on('click', bringForward); tray.on('right-click', () => tray.popUpContextMenu(trayMenu())); }
  tray.setToolTip('Muri · ' + cfg.hotkey.replace('Control', 'Ctrl'));
}
const trayMenu = () => Menu.buildFromTemplate([
  { label: 'Show the room', click: bringForward },
  { label: 'Find anything…', click: () => openQuick('find') },
  { label: 'Save a thought…', click: () => openQuick('note') },
  { label: 'Close the day…', click: () => { bringForward(); toRoom({ cmd: 'act', act: ['close-day'] }); } },
  { label: 'Performance', visible: IS_WIN, submenu: [['full', 'Full speed'], ['day', 'Everyday'], ['saver', 'Saver']].map(([k, l]) => ({ label: l, type: 'radio', checked: (cfg.mode || 'day') === k, click: () => modes?.act('go', k) })) },
  { type: 'separator' },
  { label: 'Use the room as my desktop', type: 'checkbox', checked: !!cfg.desktopMode, visible: IS_WIN, click: (i) => setDesktopMode(i.checked) },
  { label: 'Start with Windows', type: 'checkbox', checked: !!cfg.startAtLogin, click: (i) => { cfg.startAtLogin = i.checked; saveCfg(); applyLogin(); } },
  { label: 'Check-up', click: () => { bringForward(); desk?.checkup().then(() => toRoom({ cmd: 'act', act: ['go', 'tag'] })); } },
  { label: 'Reload the room', click: () => win && win.reload() },
  { label: 'Restart Muri', click: restart },
  { type: 'separator' },
  { label: 'Restart Muri', click: () => again() },
  { label: 'Quit (back to the normal desktop)', click: quit },
]);

function restart() { quitting = true; app.relaunch(); app.quit(); }
async function again() { let s = null; try { s = await desk?.updates(true); } catch (e) { /* no matter */ } if (s?.next) { const r = await desk.install(); if (r.ok) return { ok: true, version: r.version }; } setTimeout(restart, 250); return { ok: true }; } // a new version that is waiting comes along

/* ---------- opening things ---------- */
const expand = (t) => t.replace(/%([A-Za-z0-9_()]+)%/g, (m, k) => process.env[k] ?? m);
function fromRoom(e) { const u = e.senderFrame && e.senderFrame.url; return typeof u === 'string' && u.startsWith('room://app/') && e.senderFrame === e.sender.mainFrame; }
function run(file, args = []) {
  return new Promise((res) => {
    try { const c = spawn(file, args, { detached: true, stdio: 'ignore' }); c.once('spawn', () => { c.unref(); res({ ok: true }); }); c.once('error', () => res({ ok: false, error: 'Could not start ' + file })); }
    catch (e) { res({ ok: false, error: 'Could not start ' + file }); }
  });
}
async function openTarget(raw) {
  const t = expand(String(raw || '').trim().replace(/^"|"$/g, ''));
  if (!t || t.length > 2000) return { ok: false, error: 'Nothing to open' };
  if (/^(https?:\/\/|mailto:)/i.test(t) || /^ms-settings:[a-z0-9-]*$/i.test(t)) { await shell.openExternal(t); return { ok: true }; }
  if (IS_WIN && /^shell:AppsFolder\\[\w.\-!{}\\ ()]+$/i.test(t)) return run('explorer.exe', [t]); // Store apps and anything else in the Start menu
  if (/^shell:[a-z ]+$/i.test(t)) return IS_WIN ? run('explorer.exe', [t]) : run('gio', ['open', /recycle/i.test(t) ? 'trash:///' : app.getPath('home')]); // Recycle Bin, This PC…
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) return { ok: false, error: 'Only web links, folders, files and apps can be opened.' };
  if (path.isAbsolute(t)) {
    if (!fs.existsSync(t)) return { ok: false, error: 'Not found: ' + t };
    if (!IS_WIN && /\.desktop$/i.test(t)) return run('gio', ['launch', t]);
    const err = await shell.openPath(t); return err ? { ok: false, error: err } : { ok: true };
  }
  if (/^[\w.-]+$/.test(t)) return run(t); // a program on the PATH, like wt.exe; started directly, no shell
  return { ok: false, error: 'Use a full path, like C:\\Projects\\my-app' };
}

/* ---------- the Desktop folder, shown in the room's Desktop drawer ---------- */
const deskDirs = () => [app.getPath('desktop'), IS_WIN ? path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop') : null].filter((d) => d && fs.existsSync(d));
const isDesktopPath = (p) => typeof p === 'string' && deskDirs().some((d) => path.dirname(path.resolve(p)).toLowerCase() === d.toLowerCase());
const iconCache = new Map();
async function iconFor(p, ext) {
  const key = ext === '.lnk' || ext === '.exe' || ext === '.url' || ext === '' ? p : ext;
  if (iconCache.has(key)) return iconCache.get(key);
  let url = ''; try { url = (await app.getFileIcon(p, { size: 'large' })).toDataURL(); } catch (e) { /* no icon */ }
  iconCache.set(key, url); return url;
}
async function listDesktop() {
  const out = [];
  for (const dir of deskDirs()) {
    let names = []; try { names = fs.readdirSync(dir); } catch (e) { continue; }
    for (const name of names) {
      if (/^desktop\.ini$/i.test(name) || name.startsWith('~$')) continue;
      const p = path.join(dir, name); let st; try { st = fs.statSync(p); } catch (e) { continue; }
      const ext = st.isDirectory() ? '' : path.extname(name).toLowerCase();
      out.push({ name: /\.(lnk|url)$/i.test(name) ? name.replace(/\.(lnk|url)$/i, '') : name, file: name, path: p, dir: st.isDirectory(), ext, size: st.size, mtime: st.mtimeMs, shared: dir !== app.getPath('desktop') });
      if (out.length >= 200) break;
    }
  }
  out.sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name));
  await Promise.all(out.map(async (f) => { f.icon = await iconFor(f.path, f.ext); }));
  return out;
}
let deskWatchers = [], deskT = null;
function watchDesktop() {
  deskWatchers.forEach((w) => w.close()); deskWatchers = [];
  for (const d of deskDirs()) { try { deskWatchers.push(fs.watch(d, () => { clearTimeout(deskT); deskT = setTimeout(() => send('room:desktopChanged'), 400); })); } catch (e) { /* skip */ } }
}
function uniqueName(dir, base, ext = '') { let n = base + ext, i = 2; while (fs.existsSync(path.join(dir, n))) n = `${base} (${i++})${ext}`; return n; }
function newOnDesktop(kind) {
  const dir = app.getPath('desktop');
  const name = kind === 'folder' ? uniqueName(dir, 'New folder') : uniqueName(dir, 'New Text Document', '.txt');
  const p = path.join(dir, name);
  if (kind === 'folder') fs.mkdirSync(p); else fs.writeFileSync(p, '');
  send('room:cmd', { cmd: 'desktop', select: p, rename: true }); return p;
}
function itemMenu(p) {
  if (!isDesktopPath(p)) return;
  Menu.buildFromTemplate([
    { label: 'Open', click: () => openTarget(p) },
    { label: 'Show in folder', click: () => shell.showItemInFolder(p) },
    { type: 'separator' },
    { label: 'Rename', click: () => send('room:cmd', { cmd: 'desktop', select: p, rename: true }) },
    { label: 'Copy path', click: () => clipboard.writeText(p) },
    { type: 'separator' },
    { label: 'Move to Recycle Bin', click: () => shell.trashItem(p).catch((e) => send('room:toast', { t: 'Not moved', s: e.message })) },
  ]).popup({ window: win });
}
// The few system controls a Linux desktop can't do without. Windows has its taskbar for these.
const linuxMenu = () => [
  { label: 'Wi-Fi', click: () => run('foot', ['-T', 'Wi-Fi', 'nmtui']) }, { label: 'Sound', click: () => run('pavucontrol') }, { label: 'Displays', click: () => run('wdisplays') },
  { label: 'Lock    Super+L', click: () => run('swaylock', ['-f', '-c', '1c1f22']) },
  { label: 'Power', submenu: [{ label: 'Sleep', click: () => run('systemctl', ['suspend']) }, { label: 'Restart', click: () => run('systemctl', ['reboot']) }, { label: 'Shut down', click: () => run('systemctl', ['poweroff']) }, { type: 'separator' }, { label: 'Log out', click: () => run('labwc', ['--exit']) }] },
];
function roomMenu() {
  const desk = app.getPath('desktop');
  Menu.buildFromTemplate([
    { label: 'Search…    Ctrl+K', click: () => send('room:palette') },
    { label: 'Save a thought…    N', click: () => send('room:cmd', { cmd: 'note' }) },
    { label: 'Desktop files    D', click: () => send('room:cmd', { cmd: 'desktop' }) },
    { label: 'Close the day…', click: () => send('room:cmd', { cmd: 'act', act: ['close-day'] }) },
    { type: 'separator' },
    { label: 'New', submenu: [{ label: 'Folder', click: () => newOnDesktop('folder') }, { label: 'Text document', click: () => newOnDesktop('text') }] },
    { label: 'Open the Desktop folder', click: () => shell.openPath(desk) },
    { label: 'Open in Terminal', click: () => (IS_WIN ? run('wt.exe', ['-d', desk]) : run('foot', ['-D', desk])) },
    { label: 'Recycle Bin', click: () => openTarget('shell:RecycleBinFolder') },
    { type: 'separator' },
    { label: 'Refresh', click: () => send('room:cmd', { cmd: 'refresh' }) },
    ...(IS_WIN ? [{ label: 'Display settings', click: () => shell.openExternal('ms-settings:display') }] : LINUX_DESK ? linuxMenu() : []),
    { label: 'Personalize the room', click: () => send('room:cmd', { cmd: 'settings', tab: 'look' }) },
    { label: 'Room settings', click: () => send('room:cmd', { cmd: 'settings' }) },
    { type: 'separator' },
    { label: 'Use the room as my desktop', type: 'checkbox', checked: !!cfg.desktopMode, visible: IS_WIN, click: (i) => setDesktopMode(i.checked) },
  ]).popup({ window: win });
}

/* ---------- project folders: %USERPROFILE%\\Muri\\<Area>\\<Project> ---------- */
const PROJECTS = path.join(app.getPath('home'), 'Muri');
const safeName = (s) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 60);
function projectDir(area, name) { // always two folders below Muri, whatever the page sends
  const a = safeName(area), n = safeName(name); if (!a || !n) return null;
  const p = path.join(PROJECTS, a, n); return path.dirname(path.dirname(p)) === PROJECTS ? p : null;
}
async function projectFiles(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    if (/^(desktop\.ini|thumbs\.db)$/i.test(name) || name.startsWith('~$')) continue;
    const p = path.join(dir, name); let st; try { st = fs.statSync(p); } catch (e) { continue; }
    out.push({ name, path: p, dir: st.isDirectory(), ext: st.isDirectory() ? '' : path.extname(name).toLowerCase(), mtime: st.mtimeMs });
  }
  out.sort((a, b) => b.mtime - a.mtime); const top = out.slice(0, 40); // newest first: what you touched last
  await Promise.all(top.map(async (f) => { f.icon = await iconFor(f.path, f.ext); })); return top;
}
// The diagram app: your own copy if you keep one in %USERPROFILE%\\diagrams, otherwise the one that came with the room.
function diagrams() {
  for (const p of [path.join(app.getPath('home'), 'diagrams', 'index.html'), path.join(app.getPath('home'), 'diagrams', 'diagrams.html'), path.join(ROOT, 'apps', 'diagrams.html')]) {
    try { if (fs.statSync(p).size > 20e6) continue; const t = fs.readFileSync(p, 'utf8'); if (p.startsWith(ROOT) || (/\bGeminiAdapter\b/.test(t) && /\bEXTERNAL_MODE\b/.test(t) && /\bView3D\b/.test(t))) return t; } catch (e) { /* next */ } // an older the diagram app at home doesn't replace the full one
  }
  return null;
}

// It runs whole, at an address of its own, so its projects and keys stay apart from the room's. Two small scripts connect it to the bench.
function flowPage(p) {
  if (p !== '/' && p !== '/index.html') return new Response('Not found', { status: 404 }); const t = diagrams(); if (!t) return new Response('The diagram app is missing', { status: 404 });
  const part = (n) => '<script>' + fs.readFileSync(path.join(ROOT, 'flow', n), 'utf8') + '</script>'; const h = t.replace(/<head[^>]*>/i, (m) => m + part('head.js')), i = h.lastIndexOf('</body>');
  return new Response(h.slice(0, i) + part('link.js') + h.slice(i), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

/* ---------- Downloads → inbox tray ---------- */
let watcher = null; const pending = new Map(); const sent = new Map();
const MODE_BY_EXT = [[/\.(mp4|mov|mkv|png|jpe?g|webp|gif|psd|ai|svg|wav|mp3|aac|braw|drp|blend|glb|fbx)$/i, 'create'], [/\.(zip|7z|tar|gz|js|ts|py|json|apk|aab|exe|msi|ino|asc|sql|html|css|ipynb)$/i, 'build'], [/\.(csv|xlsx?|pptx?|vcf)$/i, 'sell']];
const human = (n) => (n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB');
function watchDownloads() {
  if (watcher) { watcher.close(); watcher = null; }
  if (!cfg.watchDownloads) return;
  const dir = app.getPath('downloads');
  try {
    if (!fs.existsSync(dir)) return;
    watcher = fs.watch(dir, (_ev, name) => {
      if (!name || /\.(crdownload|part|partial|tmp|download|opdownload)$/i.test(name) || /^(~\$|\.|desktop\.ini$)/i.test(name)) return;
      clearTimeout(pending.get(name)); pending.set(name, setTimeout(() => settle(dir, name), 2500));
    });
  } catch (e) { console.error('watch failed', e); }
}
async function settle(dir, name) {
  pending.delete(name);
  const p = path.join(dir, name); let st;
  try { st = fs.statSync(p); } catch (e) { return; }
  if (!st.isFile() || Date.now() - Math.max(st.birthtimeMs, st.mtimeMs) > 3 * 60e3) return;
  if (sent.has(name) && Date.now() - sent.get(name) < 60e3) return;
  sent.set(name, Date.now());
  const mode = (MODE_BY_EXT.find(([re]) => re.test(name)) || [0, 'ops'])[1];
  const item = { id: Math.round(st.birthtimeMs).toString(36) + '-' + name.length, name, path: p, size: human(st.size), mode };
  send('room:download', item);
  const key = ingestKey();
  if (key && /^https:\/\/[a-z0-9-]+\.supabase\.co\/functions\/v1\/bench-ingest$/.test(cfg.ingestUrl)) {
    try {
      await net.fetch(cfg.ingestUrl, { method: 'POST', headers: { 'content-type': 'application/json', 'x-bench-key': key },
        body: JSON.stringify({ source: 'file', external_id: 'dl-' + item.id, sender: 'Downloads', title: name, body: item.size, url: p, kind: 'read', mode, priority: 1 }) });
    } catch (e) { /* offline: the tray still shows it locally */ }
  }
}

/* ---------- messages from the room page ---------- */
function handle(ch, fn) { ipcMain.handle(ch, (e, ...a) => (fromRoom(e) ? fn(...a) : { ok: false, error: 'Not allowed' })); }
handle('room:open', async (t) => { const r = await openTarget(t); if (r.ok) pc.used(expand(String(t))); if (r.ok && cfg.hideOnLaunch && !attached && !/^https?:/i.test(String(t))) win.minimize(); return r; });
handle('room:getConfig', () => publicCfg());
handle('room:setConfig', (p = {}) => {
  if ('startAtLogin' in p) { cfg.startAtLogin = !!p.startAtLogin; applyLogin(); }
  if ('hideOnLaunch' in p) cfg.hideOnLaunch = !!p.hideOnLaunch;
  let ch = keys?.set(p) || false; if (ch) keys.apply(); for (const k of ['hotkey', 'findKey', 'noteKey']) if (typeof p[k] === 'string' && p[k].trim() && p[k] !== cfg[k]) { cfg[k] = p[k].trim().slice(0, 60); ch = true; }
  if (ch) { registerHotkeys(); makeTray(); }
  if ('linePics' in p) cfg.linePics = !!p.linePics; if ('lookForUpdates' in p) cfg.lookForUpdates = !!p.lookForUpdates;
  if ('watchDownloads' in p) { cfg.watchDownloads = !!p.watchDownloads; watchDownloads(); }
  if (typeof p.ingestKey === 'string' && p.ingestKey) cfg.ingestKeyEnc = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(p.ingestKey.slice(0, 200)).toString('base64') : '';
  saveCfg();
  if ('desktopMode' in p) setTimeout(() => setDesktopMode(p.desktopMode), 50);
  return { ...publicCfg(), hotkeyError };
});
// what moved in the project folders: names and dates only (activity.cjs)
handle('room:activity', (dirs, root) => (Array.isArray(dirs) ? activity(dirs, typeof root === 'string' && root ? root : '') : null));
// your books: a folder you chose, only PDF and EPUB files in it (books.cjs)
handle('room:books', () => books.list());
handle('room:booksFolder', async (off) => { if (off) return books.choose(''); const d = await pc.pickFolder(cfg.booksDir || ''); return d ? books.choose(d) : { ok: false, error: '' }; });
// one brief for your AI tools, in a folder you chose (brief.cjs)
handle('room:brief', (text) => (brief ? brief.write(text) : { ok: false, error: 'Not ready' }));
handle('room:briefFolder', async (off) => { if (off) return brief.choose(''); const d = await pc.pickFolder(cfg.briefDir || ''); return d ? brief.choose(d) : { ok: false, error: '' }; });
handle('room:setIngest', (o = {}) => { if (typeof o.api === 'string' && /^https:\/\//.test(o.api)) { cfg.ingestUrl = o.api; saveCfg(); } return { ok: true }; });
handle('room:saveBackup', async (json) => {
  const r = await dialog.showSaveDialog(win, { title: 'Save a backup of your room', defaultPath: path.join(app.getPath('documents'), 'Muri backup.json'), filters: [{ name: 'Room backup', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return { ok: false, error: 'Cancelled' };
  try { fs.writeFileSync(r.filePath, json); return { ok: true, path: r.filePath }; } catch (e) { return { ok: false, error: e.message }; }
});
// a setup file in the data folder fills the room with your projects once (see room/setup.js); what was there is saved next to it first
handle('room:setup', () => { try { const f = [path.join(__dirname, 'setup.json'), path.join(app.getPath('userData'), 'setup.json')].find((p) => fs.existsSync(p)); if (fs.statSync(f).size > 6e6) return null; const s = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); if (typeof s.briefDir === 'string' && cfg.briefDir === undefined) brief?.choose(s.briefDir); if (typeof s.booksDir === 'string' && cfg.booksDir === undefined) books.choose(s.booksDir); return { setup: s }; } catch (e) { return null; } });
handle('room:setupBackup', (json) => { try { let f = path.join(app.getPath('userData'), 'before setup.json'); if (fs.existsSync(f)) f = path.join(app.getPath('userData'), 'before setup ' + new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-') + '.json'); fs.writeFileSync(f, json); return { ok: true, path: f }; } catch (e) { return { ok: false, error: e.message }; } });
handle('room:openDataFolder', () => shell.openPath(app.getPath('userData')));
handle('room:quit', () => quit());
handle('room:desktopList', () => listDesktop());
handle('room:desktopNew', (kind) => { try { return { ok: true, path: newOnDesktop(kind === 'folder' ? 'folder' : 'text') }; } catch (e) { return { ok: false, error: e.message }; } });
handle('room:rename', (p, name) => {
  if (!isDesktopPath(p) || typeof name !== 'string' || !name.trim() || /[\\/:*?"<>|]/.test(name) || name.length > 200) return { ok: false, error: 'That name can’t be used' };
  const to = path.join(path.dirname(p), name.trim());
  if (fs.existsSync(to)) return { ok: false, error: 'Something with that name is already there' };
  try { fs.renameSync(p, to); return { ok: true, path: to }; } catch (e) { return { ok: false, error: e.message }; }
});
handle('room:trash', async (p) => { if (!isDesktopPath(p)) return { ok: false, error: 'Not allowed' }; try { await shell.trashItem(p); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } });
handle('room:dropToDesktop', async (paths) => {
  if (!Array.isArray(paths)) return { ok: false }; const dir = app.getPath('desktop'); let n = 0;
  for (const src of paths.slice(0, 50)) {
    if (typeof src !== 'string' || !path.isAbsolute(src) || !fs.existsSync(src)) continue;
    if (path.dirname(src).toLowerCase() === dir.toLowerCase()) continue;
    const ext = path.extname(src); const dest = path.join(dir, uniqueName(dir, path.basename(src, ext), ext));
    try { await fs.promises.cp(src, dest, { recursive: true, errorOnExist: true }); n++; } catch (e) { console.error(e); }
  }
  return { ok: true, copied: n };
});
handle('room:diagrams', () => { const t = diagrams(); return t  ? t : null; });
handle('room:projectList', async (area, name) => { const d = projectDir(area, name); if (!d || !fs.existsSync(d)) return { ok: false }; try { return { ok: true, dir: d, files: await projectFiles(d) }; } catch (e) { return { ok: false, error: e.message }; } });
handle('room:projectMake', (area, name) => { const d = projectDir(area, name); if (!d) return { ok: false, error: 'That name can’t be a folder' }; try { fs.mkdirSync(d, { recursive: true }); return { ok: true, dir: d }; } catch (e) { return { ok: false, error: e.message }; } });
handle('room:projectOpen', async (area, name) => { const d = projectDir(area, name); if (!d || !fs.existsSync(d)) return { ok: false, error: 'No folder yet' }; const err = await shell.openPath(d); return err ? { ok: false, error: err } : { ok: true }; });
handle('room:projectDrop', async (area, name, paths) => { // copies, never moves
  const d = projectDir(area, name); if (!d || !Array.isArray(paths)) return { ok: false, error: 'Nothing to copy' }; let n = 0;
  try { fs.mkdirSync(d, { recursive: true }); } catch (e) { return { ok: false, error: e.message }; }
  for (const src of paths.slice(0, 50)) {
    if (typeof src !== 'string' || !path.isAbsolute(src) || !fs.existsSync(src) || d.toLowerCase().startsWith(path.resolve(src).toLowerCase())) continue;
    const ext = path.extname(src); try { await fs.promises.cp(src, path.join(d, uniqueName(d, path.basename(src, ext), ext)), { recursive: true, errorOnExist: true }); n++; } catch (e) { console.error(e); }
  }
  return { ok: true, copied: n };
});
handle('room:notify', (t, b) => { if (!Notification.isSupported()) return { ok: false }; const n = new Notification({ title: String(t).slice(0, 80), body: String(b || '').slice(0, 200), icon: path.join(__dirname, 'icon.png'), silent: true }); n.on('click', bringForward); n.show(); return { ok: true }; });
handle('pc:find', (q) => pc.find(q));
handle('pc:apps', () => pc.allApps());
handle('pc:dressed', (name, target, png) => pc.dressed(String(name), String(target), png));
handle('pc:recent', () => pc.recent());
handle('pc:pulse', (d) => (typeof d === 'string' && path.isAbsolute(d) ? pc.pulse(d) : null));
handle('pc:openWith', (tool, d) => pc.openWith(String(tool), d));
handle('pc:pickFolder', (from) => pc.pickFolder(typeof from === 'string' ? from : ''));
handle('pc:show', (p) => { if (typeof p === 'string' && path.isAbsolute(p) && fs.existsSync(p)) { shell.showItemInFolder(p); return { ok: true }; } return { ok: false, error: 'Not found' }; });
handle('pc:rebuild', () => { pc.rebuild(); return { ok: true }; });
handle('room:dictate', async (here) => (here && IS_WIN ? { ok: (await ask('dictate')) === 'ok' } : say())); // Windows voice typing writes into the small window
handle('room:quick', (mode) => { openQuick(mode === 'note' ? 'note' : 'find'); return { ok: true }; });
handle('room:do', (d) => { if (!d || typeof d !== 'object') return { ok: false }; const quiet = d.cmd === 'thought' || (d.cmd === 'act' && Array.isArray(d.act) && d.act[0] === 'timer'); if (!quiet) { hideQuick(); setTimeout(bringForward, 60); } toRoom(JSON.parse(JSON.stringify(d))); return { ok: true }; });
// the laptop: your windows, volume, health, a look in a file, new versions (desk.cjs)
handle('desk:windows', async () => ({ list: await desk.snapshot(), pics: desk.pictures() }));
handle('desk:act', (what, h) => desk.act(String(what), h));
handle('desk:volume', (v) => desk.volume(typeof v === 'number' ? v : undefined));
handle('desk:mute', (m) => desk.mute(!!m));
handle('desk:panel', async (k) => { const u = { wifi: 'ms-availablenetworks:', battery: 'ms-settings:powersleep', sound: 'ms-settings:sound' }[k]; if (!u) return { ok: false }; if (IS_WIN) await shell.openExternal(u); else if (LINUX_DESK) (k === 'wifi' ? run('foot', ['-T', 'Wi-Fi', 'nmtui']) : run('pavucontrol')); return { ok: true }; });
handle('desk:checkup', (again) => (again ? desk.checkup() : desk.last() || desk.checkup('at the start')));
handle('desk:peek', (p) => desk.peek(p));
handle('desk:newest', async (d, n) => { if (typeof d !== 'string' || !path.isAbsolute(d) || !fs.existsSync(d)) return []; const l = desk.newest(d, Math.min(8, Number(n) || 4)); await Promise.all(l.map(async (f) => { f.icon = await iconFor(f.path, path.extname(f.path).toLowerCase()); })); return l; });
handle('desk:update', (asked) => (asked ? desk.updates(true) : desk.state()));
handle('desk:install', () => desk.install());
handle('room:modes', (what, key) => (modes ? modes.act(String(what), String(key || '')) : { ok: false }));
handle('room:wake', () => wakeRoom()); handle('room:still', () => goStill());
ipcMain.on('room:stillUp', (e) => { if (fromRoom(e) && cfg.tries) { cfg.tries = 0; saveCfg(); } });
handle('room:memory', (what, key) => (memory ? memory.act(String(what), String(key || '')) : { ok: false }));
handle('room:restart', () => again());
handle('desk:goBack', () => desk.goBack());
handle('desk:keep', () => desk.keep());
handle('desk:softGL', (on) => { cfg.softGL = !!on; saveCfg(); setTimeout(restart, 300); return { ok: true }; });
ipcMain.on('room:hello', (e) => { if (fromRoom(e) && win && e.sender === win.webContents) { roomUp = true; if (!started.room) started.room = Date.now() - process.getCreationTime(); if (cfg.tries) { cfg.tries = 0; saveCfg(); } waiting.splice(0).forEach((d) => send('room:cmd', d)); } });
ipcMain.on('quick:hide', (e) => { if (fromRoom(e)) hideQuick(); });
ipcMain.on('room:itemMenu', (e, p) => { if (fromRoom(e)) itemMenu(p); });
ipcMain.on('desk:menu', (e, h) => { if (!fromRoom(e)) return; const go = (w) => () => desk.act(w, h).then((r) => { if (!r.ok) send('room:toast', { t: 'Not done', s: r.error }); }); Menu.buildFromTemplate([{ label: 'Bring to the front', click: go('front') }, { label: 'Minimise', click: go('min') }, { type: 'separator' }, { label: 'Close', click: go('close') }]).popup({ window: win }); });
ipcMain.on('room:roomMenu', (e) => { if (fromRoom(e)) roomMenu(); });
ipcMain.on('room:startDrag', async (e, p) => {
  if (!fromRoom(e) || !isDesktopPath(p) || !fs.existsSync(p)) return;
  let icon; try { icon = await app.getFileIcon(p, { size: 'normal' }); } catch (x) { icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 32, height: 32 }); }
  e.sender.startDrag({ file: p, icon });
});

/* ---------- start ---------- */
app.on('second-instance', (e, argv) => {
  if (argv.includes('--restart')) return restart();
  if (argv.includes('--check-up')) return void desk?.walk().then((r) => { if (r) shell.openPath(path.join(app.getPath('userData'), 'check-up')); });
  bringForward();
});
// A new version that can't open the room twice in a row puts the old one back by itself.
if (cfg.updated) { cfg.tries = (cfg.tries || 0) + 1; saveCfg(); }
app.whenReady().then(() => {
  protocol.handle('room', (req) => {
    const u = new URL(req.url);
    let rel = decodeURIComponent(u.pathname); if (rel === '/' || !rel) rel = '/index.html';
    const file = path.normalize(path.join(ROOT, rel));
    if (u.host === 'flow') return flowPage(u.pathname);
    if (u.host === 'app' && rel === '/still.jpg') return fs.existsSync(STILL()) ? net.fetch(pathToFileURL(STILL()).toString()) : new Response('', { status: 404 });
    if (u.host === 'app' && rel.startsWith('/book/')) return books.serve(rel.slice(6), req.headers.get('range'));
    if (u.host !== 'app' || !file.startsWith(ROOT + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  // Microphone and PC sound (for the lava lamp) are for the room itself, never for a page inside it.
  const flowMay = (perm, url) => ['fullscreen', 'clipboard-sanitized-write', 'clipboard-read'].includes(perm) && /^room:\/\/flow(\/|$)/.test(String(url || '')); // copy, paste and full screen inside the diagram app
  const mine = (wc, frameUrl, isMain) => !!win && wc === win.webContents && isMain !== false && String(frameUrl || '').startsWith('room://app/');
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => cb((['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write'].includes(perm) && mine(wc, d.requestingUrl, d.isMainFrame)) || flowMay(perm, d.requestingUrl)));
  session.defaultSession.setPermissionCheckHandler((wc, perm, origin, d) => ['media', 'display-capture', 'fullscreen', 'clipboard-sanitized-write'].includes(perm) && String(origin || '').startsWith('room://app') && d.isMainFrame !== false || flowMay(perm, origin));
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    if (!req.frame || req.frame !== win?.webContents.mainFrame) return cb({});
    desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }).then((s) => (s[0] ? cb({ video: s[0], ...(IS_WIN ? { audio: 'loopback' } : {}) }) : cb({}))).catch(() => cb({}));
  });
  // Files saved from the room or the diagram app (exports, backups, pictures) go to Downloads, like a browser.
  session.defaultSession.on('will-download', (e, item) => {
    const dir = app.getPath('downloads'), n = path.basename(item.getFilename() || 'file').replace(/[<>:"/\\|?*]/g, '-'), x = path.extname(n), base = n.slice(0, n.length - x.length); let to = path.join(dir, n); for (let i = 2; fs.existsSync(to); i++) to = path.join(dir, `${base} (${i})${x}`);
    item.setSavePath(to); item.once('done', (ev, st) => send('room:toast', st === 'completed' ? { t: 'Saved to Downloads', s: path.basename(to) } : { t: 'Not saved', s: n }));
  });
  if (IS_WIN) startHelper();
  pc = makePc({ app, shell, dialog, win: () => win, ask, iconFor, openTarget, run, IS_WIN });
  brief = makeBrief({ cfg: () => cfg, save: saveCfg, send, data: app.getPath('userData') }); brief.start();
  desk = makeDesk({ app, ask, win: () => (win && !win.isDestroyed() ? win : null), hwnd, send, cfg, saveCfg, isAttached: () => attached, reattach: attach, isResting: () => resting, isStill: () => still, shortcuts, pc: () => pc, iconFor, quit: () => { quitting = true; app.quit(); }, IS_WIN, PKG, started });
  if (cfg.updated && cfg.tries > 2 && desk.goBack().ok) return;
  keys = KEYS({ cfg, calm: hideQuick, run: (k) => KEY_DOES[k]?.(), tell: () => { // once, so nobody wonders where Start went
    if (keys.state() === 'error') return toRoom({ cmd: 'toast', t: 'The Windows key works as before', s: 'Muri couldn’t watch it on this computer.' });
    if (cfg.keysTold) return; cfg.keysTold = true; saveCfg(); toRoom({ cmd: 'toast', t: 'Your Windows and Copilot keys open Muri now', s: 'Ctrl+Esc still opens Start. Change it in Settings, Windows app.' });
  } }); keys.apply(); for (const e of ['resume', 'unlock-screen']) require('electron').powerMonitor.on(e, () => keys.again());
  if (IS_WIN) memory = MEMORY({ cfg, save: saveCfg, ask, send, data: app.getPath('userData'), iconFor: (f) => iconFor(f, path.extname(f).toLowerCase()), resting: () => resting, covered: () => attached ? resting : !win?.isFocused(), pids: () => app.getAppMetrics().map((m) => m.pid), tell: (t, b) => { if (!Notification.isSupported()) return; const n = new Notification({ title: t, body: b, silent: true, icon: ICON }); n.on('click', () => goIn(['memory'])); n.show(); } });
  if (IS_WIN) { modes = MODES({ cfg, save: saveCfg, ask, send, memory, resting: () => resting, own: app.getAppPath(), elevate: (c) => memory.elevate(c), relaunch: async () => { await picture(); restart(); }, openSettings: (u) => shell.openExternal(u), runWsl: () => new Promise((r) => { const c = spawn('wsl.exe', ['--shutdown'], { windowsHide: true, stdio: 'ignore' }); c.on('error', () => r(false)); c.on('exit', (n) => r(n === 0)); }) }); const M = require('electron').powerMonitor; for (const e of ['on-ac', 'on-battery', 'resume']) M.on(e, () => setTimeout(() => modes.settle(), 1500)); }
  createWindow(); registerHotkeys(); applyLogin(); makeShortcut(); makeTray(); watchDownloads(); watchDesktop(); setTimeout(() => { pc.start(); makeQuick(); desk.start(); setTimeout(() => memory?.start().then(() => modes?.start()), 6000); if (process.argv.includes('--check-up')) setTimeout(() => desk.walk(), 9000); }, 4000); // after the room is up
  screen.on('display-metrics-changed', refit); screen.on('display-added', refit); screen.on('display-removed', refit);
});
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); keys?.stop(); memory?.stop(); modes?.stop(); pc?.stop(); desk?.stop(); if (helper) { try { helper.stdin.write('quit\n'); } catch (e) { /* gone */ } } });
app.on('window-all-closed', () => { if (quitting) app.quit(); });
