import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { saveFile, MODES, MODE_INFO, store, loadAll, blocksFor, saveBlock, saveMode, loadModes, bpById, counts, lsGet, lsSet, isConfigured, getCustom, getPerf, power, APP, PHONE, addLocalItem, openTarget, getShelf, cfg, fromSync } from './data.js';
import { blockCanvas, drawBlock, keyCanvas, labelCanvas, sheetCanvas, tagCanvas, stateColor, cornerMural, wordsMural, quoteFrame, ready as canvasReady } from './canvases.js';
import { initPanels, wirePanels, openInbox, renderInbox, openBlock, openBlueprint, pickSlot, closeAll, deckBar, loadDeck, remakePanel } from './panels.js';
import { isDark, setLook as setTheme, onDark } from './dark.js';
import { createGlide, notched } from './glide.js';
import { initApps } from './apps.js';
import { initMemory } from './memory.js';
import { initSettings, openSettings, closeSettings, openPalette, closePalette } from './settings.js';
import { initDesktop, openDesktop, closeDesktop, toggleDesktop, desktopFiles, isOpen as desktopOpen } from './desktop.js';
import * as kv from './kv.js';
import * as P from './places.js';
import { createHouse, FH } from './house.js';
import { createPlan, SHEET } from './plan.js';
import { createBoard, ensureBoard } from './board.js';
import { lavaLamp, caseCanvas, spineCanvas, ballTexture, keepUps } from './play.js';
import * as MU from './music.js';
import { createClock, chime, mmss, CLOCK_COLORS } from './clock.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TH from './thoughts.js';
import { initPickup, openPickup, closePickup, refreshPickup, isOpen as pickupOpen } from './pickup.js';
import { initSheet, openRoom, openThing, closeSheet, isOpen as sheetOpen, openId, refresh as refreshSheet, launch, startProject } from './sheet.js';
import { gmailOn, loadGmail } from './feeds.js';
import { createWindows } from './windows.js';
import { createMats } from './mats.js';
import { STAGES } from './matkinds.js';
import { createFocus } from './focus.js';
import { createClosing } from './closing.js';
import { takeSetup } from './setup.js';
import conf from './config.js';
import { createRadio } from './radio.js';
import { createParcel, createTag } from './parcel.js';
import { createLetters } from './letters.js';
import { initPeek, hold as holdFile, ate, isPeeking } from './peek.js';
import { useLines, linesPass } from './blueprint.js';
import { createWall } from './wall.js';
import { createFlip } from './flip.js';
import { readFile } from './diagrams.js';
import { createStand } from './daystand.js';
import { createLedger } from './ledger.js';
import * as LEDGER from './ledger.js';
import * as SAY from './saying.js';
import { createWork } from './work.js';
import * as SUG from './suggest.js';
import * as ADAPT from './adapt.js';
import * as BOOKS from './books.js';
import { createLibrary } from './library.js';
import { createReader } from './reader.js';
import { clapper } from './clapper.js';
import { createPet } from './pet.js';
import { createDen } from './den.js';
import { warm } from './pieces.js';
import { workBrief } from './brief.js';
import * as DAY from './day.js';
import { createStart, level, chosen, LEVELS } from './start.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
const setIn = APP?.setup || conf.setup ? await takeSetup().catch((e) => ({ error: e.message })) : null; // your projects go in before anything is set out

const $ = (s) => document.querySelector(s);
const SHOT = new URLSearchParams(location.search).has('shot');
const hot = window.claude && window.claude.hot;
const LINES = lsGet('room3d', 'real') === 'lines' || new URLSearchParams(location.search).has('lines'); // the blueprint room: white lines on blue
if (LINES) useLines();

/* ---------------- renderer ---------------- */
const canvas = $('#c');
const batt = navigator.getBattery ? await Promise.race([navigator.getBattery().catch(() => null), new Promise((r) => setTimeout(r, 400, null))]) : null;
if (batt) power.battery = !batt.charging;
if (APP?.getConfig) try { power.saver = (await APP.getConfig())?.mode === 'saver'; if (power.saver) power.battery = true; } catch (e) { /* as usual */ }
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: power.battery ? 'low-power' : 'high-performance', preserveDrawingBuffer: SHOT }); } catch (e) { noPicture(); throw e; } // on battery, don't wake the big graphics chip
function noPicture() { // no working graphics driver: the app starts again with the processor drawing the blueprint room
  lsSet('room3d', 'lines'); if (APP?.softGL && !sessionStorage.getItem('muri.soft')) { sessionStorage.setItem('muri.soft', '1'); APP.softGL(true); return; }
  window.muriIntro?.ready(); document.body.insertAdjacentHTML('beforeend', '<div id="nogl"><b>Muri can’t draw here</b><p>This computer or browser has no working 3D graphics. Update the graphics driver, or turn on hardware acceleration in the browser, then open Muri again.</p></div>');
}
{ const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); power.nvidia = /nvidia|geforce|rtx|quadro/i.test(String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))); }
let perf = getPerf();
const pixelRatio = () => Math.max(0.5, Math.min(2, (window.devicePixelRatio || 1) * perf.scale));
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !LINES;
renderer.shadowMap.autoUpdate = false; // the sun and the room are still: redraw shadows only when something on the bench moves
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdde3e6);
const pmrem = new THREE.PMREMGenerator(renderer);
if (!LINES) scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;

const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.05, 60);
let sc = 'room'; // which scene is on screen: 'room', 'house' or 'library'
const narrow = () => innerWidth < 760;

/* ---------------- textures ---------------- */
const manager = new THREE.LoadingManager();
const loader = new THREE.TextureLoader(manager);
const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function T(name, { srgb = true, rx = 1, ry = 1, rot = 0 } = {}) {
  if (LINES && !/^(leaf|photo|portrait|note|keys|rug\.)/.test(name)) return null; // a blueprint has no wood or plaster
  const t = loader.load(window.muriPack?.[name] || 'tex/' + name);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  if (rot) { t.center.set(0.5, 0.5); t.rotation = rot; }
  t.anisotropy = aniso;
  return t;
}
const std = (o) => new THREE.MeshStandardMaterial(o);
const M = {
  plaster: std({ map: T('plaster.jpg', { rx: 3, ry: 1.6 }), normalMap: T('plaster_n.webp', { srgb: false, rx: 3, ry: 1.6 }), normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.94 }),
  ceiling: std({ color: 0xf4f2ee, roughness: 0.96 }),
  trim: std({ color: 0xf6f5f1, roughness: 0.45 }),
  floor: std({ map: T('floor.webp'), normalMap: T('floor_n.webp', { srgb: false }), roughnessMap: T('floor_r.webp', { srgb: false }), normalScale: new THREE.Vector2(0.55, 0.55), roughness: 1.0, color: 0xe6d9c8 }),
  bench: std({ map: T('bench.webp'), normalMap: T('bench_n.webp', { srgb: false }), normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.52 }),
  oak: std({ map: T('oak.webp'), roughness: 0.6 }),
  oakZ: std({ map: T('oak.webp', { rot: Math.PI / 2, rx: 0.35, ry: 1 }), roughness: 0.6 }),
  oakLight: std({ map: T('maple.webp'), roughness: 0.55 }),
  walnut: std({ map: T('walnut.webp'), roughness: 0.5 }),
  steel: std({ color: 0x26282b, metalness: 0.65, roughness: 0.42 }),
  alu: std({ color: 0xc8ccd0, metalness: 1.0, roughness: 0.32 }),
  black: std({ color: 0x18191b, roughness: 0.55 }),
  cork: std({ map: T('cork.webp', { rx: 1.4, ry: 0.8 }), normalMap: T('cork_n.webp', { srgb: false, rx: 1.4, ry: 0.8 }), roughness: 0.97 }),
  paper: std({ color: 0xf7f3ea, roughness: 0.9 }),
  kraft: std({ color: 0xc6a47c, roughness: 0.88 }),
  plastic: std({ color: 0xdcdedf, roughness: 0.42 }),
  basket: std({ color: 0xb08656, roughness: 0.95 }),
  leaf: std({ color: 0x4f7a45, roughness: 0.75 }),
  leaf2: std({ color: 0x3e6a3c, roughness: 0.75 }),
  terracotta: std({ color: 0xb8735a, roughness: 0.85 }),
  ceramic: std({ color: 0xe9e6df, roughness: 0.35 }),
  gold: std({ color: 0xd8b25a, metalness: 1, roughness: 0.28 }),
  brass: std({ color: 0xe3b95c, metalness: 0.55, roughness: 0.32 }),
  shade: std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }),
  bulb: std({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 6 }),
};
const texMat = (name, o = {}) => std({ map: T(name), roughness: 0.85, ...(LINES ? { defines: { PHOTO: '' } } : {}), ...o });

/* ---------------- helpers ---------------- */
const sheetGeo = new THREE.BoxGeometry(0.145, 0.0018, 0.27);
const packed = new Map(); // a box with a picture on one side is two draws, not six
function pack(g, mats) {
  const uniq = [...new Set(mats)]; if (!g.index || !g.groups.length || uniq.length === mats.length) return [g, mats]; const key = g.uuid + mats.map((m) => uniq.indexOf(m)).join(''); if (packed.has(key)) return [packed.get(key), uniq];
  const src = g.index.array, out = [], q = g.clone(); q.clearGroups(); uniq.forEach((m, k) => { const s = out.length; g.groups.forEach((r) => { if (mats[r.materialIndex] === m) for (let i = r.start; i < r.start + r.count; i++) out.push(src[i]); }); q.addGroup(s, out.length - s, k); }); q.setIndex(out); if (g === sheetGeo) packed.set(key, q); return [q, uniq];
}
function mesh(g, m, { cast = true, recv = true } = {}) { if (Array.isArray(m)) [g, m] = pack(g, m); const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; }
function box(w, h, d, m, r = 0, opt) { return mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m, opt); }
function plane(w, h, m, opt = { cast: false, recv: true }) { return mesh(new THREE.PlaneGeometry(w, h), m, opt); }
function cyl(rt, rb, h, m, seg = 32, opt) { return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, opt); }
function put(o, x, y, z, rx = 0, ry = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }
function add(parent, ...objs) { objs.forEach((o) => parent.add(o)); return parent; }


/* ---------------- plants ---------------- */
const leafMat = new THREE.MeshStandardMaterial({ map: T('leaf.png'), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.62 });
const leafMat2 = new THREE.MeshStandardMaterial({ map: T('leaf2.png'), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
const leafGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const stemMat = std({ color: 0x5b6b3a, roughness: 0.8 });
const leaves = []; // left out of the contact-shadow pass, which can't see through their cut-out edges
function leaf(mat, w, h) { const m = new THREE.Mesh(leafGeo, mat); m.scale.set(w, h, 1); m.castShadow = true; m.receiveShadow = true; leaves.push(m); return m; }
function fiddle() {
  const g = new THREE.Group();
  const stems = [[0, 1.55, 0.0, 0.0], [0.09, 1.2, 0.25, 0.6], [-0.08, 1.05, -0.2, 2.2], [0.03, 0.85, 0.15, 4.0]];
  for (const [ox, hgt, lean, rot] of stems) {
    const s = new THREE.Group(); s.position.set(ox, 0.42, ox * 0.6); s.rotation.set(lean * Math.cos(rot) * 0.5, 0, lean * Math.sin(rot) * 0.5); g.add(s);
    s.add(put(cyl(0.012, 0.018, hgt, stemMat, 8), 0, hgt / 2, 0));
    const n = Math.round(hgt * 9);
    for (let i = 0; i < n; i++) {
      const t = 0.25 + (i / n) * 0.75; const l = leaf(leafMat, 0.17 + Math.random() * 0.06, 0.3 + Math.random() * 0.08);
      const a = i * 2.4 + rot; l.position.set(0, t * hgt, 0);
      l.rotation.set(0, a, 0); l.rotateX(-(0.55 + Math.random() * 0.5) + t * 0.25); s.add(l);
    }
  }
  return g;
}
function pothos(n, size, spread) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const l = leaf(leafMat2, size * (0.8 + Math.random() * 0.5), size * (0.8 + Math.random() * 0.5));
    const a = Math.random() * Math.PI * 2, r = Math.random() * spread * 0.35;
    l.position.set(Math.cos(a) * r, Math.random() * 0.06, Math.sin(a) * r); l.rotation.set(0, a + Math.PI / 2, 0); l.rotateX(-0.9 - Math.random() * 0.7); g.add(l);
  }
  for (let k = 0; k < 3; k++) { // trailing vines
    const a = Math.random() * Math.PI * 2;
    for (let j = 0; j < 6; j++) { const l = leaf(leafMat2, size * 0.8, size * 0.8); l.position.set(Math.cos(a) * (0.06 + j * 0.012), -j * 0.05, Math.sin(a) * (0.06 + j * 0.012)); l.rotation.set(0, a + Math.PI / 2, 0); l.rotateX(-1.3 + Math.random() * 0.4); g.add(l); }
  }
  return g;
}

/* ---------------- room shell ---------------- */
const room = new THREE.Group(); scene.add(room);
const RW = 6.2, RH = 2.85, BACK = -3.0;
const floor = put(plane(RW, 9.2, M.floor), 0, 0, 1.6, -Math.PI / 2); room.add(floor);
add(room,
  put(box(RW + 0.4, RH + 0.2, 0.14, M.plaster), 0, RH / 2, BACK - 0.07),
  put(box(0.14, RH + 0.2, 9.4, M.plaster), RW / 2 + 0.07, RH / 2, 1.6),
  put(box(RW + 0.4, 0.14, 9.4, M.ceiling), 0, RH + 0.07, 1.6),
  
  put(box(0.14, 0.85, 9.4, M.plaster), -RW / 2 - 0.07, 0.425, 1.6),
  put(box(0.14, RH - 2.45 + 0.1, 9.4, M.plaster), -RW / 2 - 0.07, (2.45 + RH + 0.1) / 2, 1.6),
  put(box(0.14, 1.6, 2.05, M.plaster), -RW / 2 - 0.07, 1.65, -2.075),
  put(box(0.14, 1.6, 5.45, M.plaster), -RW / 2 - 0.07, 1.65, 3.575),
);
// skirting
add(room,
  put(box(RW, 0.09, 0.018, M.trim), 0, 0.045, BACK + 0.009),
  put(box(0.018, 0.09, 6.6, M.trim), RW / 2 - 0.009, 0.045, 0.3),
  put(box(0.018, 0.09, 6.6, M.trim), -RW / 2 + 0.009, 0.045, 0.3),
);
// window
const win = new THREE.Group(); room.add(win);
const WX = -RW / 2 - 0.07, WZ0 = -1.05, WZ1 = 0.85, WY0 = 0.85, WY1 = 2.45, WZC = (WZ0 + WZ1) / 2, WYC = (WY0 + WY1) / 2;
add(win,
  put(box(0.16, 0.06, WZ1 - WZ0 + 0.12, M.trim), WX, WY1 + 0.03, WZC),
  put(box(0.16, 0.06, WZ1 - WZ0 + 0.12, M.trim), WX, WY0 - 0.03, WZC),
  put(box(0.16, WY1 - WY0, 0.06, M.trim), WX, WYC, WZ0 - 0.03),
  put(box(0.16, WY1 - WY0, 0.06, M.trim), WX, WYC, WZ1 + 0.03),
  put(box(0.06, WY1 - WY0, 0.045, M.trim), WX, WYC, WZC),
  put(box(0.06, 0.045, WZ1 - WZ0, M.trim), WX, 1.85, WZC),
  put(box(0.26, 0.035, WZ1 - WZ0 + 0.3, M.trim), WX + 0.12, WY0 - 0.06, WZC),
);
const outside = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.4), new THREE.MeshBasicMaterial({ map: T('outside.jpg'), color: new THREE.Color(2.1, 2.1, 2.0) }));
put(outside, -RW / 2 - 1.6, 1.7, WZC, 0, Math.PI / 2); room.add(outside);
const glass = new THREE.Mesh(new THREE.PlaneGeometry(WZ1 - WZ0, WY1 - WY0), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.06, metalness: 0 }));
put(glass, WX - 0.02, WYC, WZC, 0, Math.PI / 2); room.add(glass);
// sheer curtain on the window's front side
const curtain = put(box(0.05, 2.5, 0.55, std({ color: 0xf1ede5, roughness: 0.95, transparent: true, opacity: 0.92 })), -RW / 2 + 0.06, 1.55, WZ1 + 0.4); room.add(curtain);

/* ---------------- lights ---------------- */
const hemi = new THREE.HemisphereLight(0xe8eff5, 0x8a7562, 0.3); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffeccc, 7.5);
sun.position.set(-8.0, 4.7, 4.4); sun.target.position.set(0.5, 0.6, -1.7);
sun.castShadow = true; sun.shadow.mapSize.set(perf.shadow, perf.shadow);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 26 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.025;
scene.add(sun, sun.target);
const winLight = new THREE.RectAreaLight(0xeaf2ff, 7, WZ1 - WZ0, WY1 - WY0);
winLight.position.set(-RW / 2 + 0.02, WYC, WZC); winLight.lookAt(0, WYC - 0.3, WZC); scene.add(winLight);
const frontFill = new THREE.RectAreaLight(0xfff4e6, 1.3, 6, 2.6);
frontFill.position.set(0, 1.6, 3.8); frontFill.lookAt(0, 1.3, 0); scene.add(frontFill);

/* ---------------- interaction registries ---------------- */
const zones = {};
const actions = [];
function zone(name, group) { zones[name] = group; group.traverse((o) => { o.userData.zone = name; }); }
function action(o, title, sub) { o.userData.action = { title, sub }; actions.push(o); return o; }

/* ---------------- WORKBENCH ---------------- */
let mode = MODES.includes(lsGet('mode', 'build')) ? lsGet('mode', 'build') : 'build';
const bench = new THREE.Group(); room.add(bench);
const BX = 0.15, BZ = -1.55, BL = 2.4, BD = 0.86, BTOP = 0.92;
add(bench, put(box(BL, 0.07, BD, M.bench, 0.012), BX, BTOP - 0.035, BZ));
for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(bench, put(box(0.065, BTOP - 0.07, 0.065, M.steel, 0.008), BX + sx * (BL / 2 - 0.12), (BTOP - 0.07) / 2, BZ + sz * (BD / 2 - 0.09)));
for (const sz of [-1, 1]) add(bench, put(box(BL - 0.24, 0.05, 0.04, M.steel, 0.006), BX, 0.2, BZ + sz * (BD / 2 - 0.09)));
for (const sx of [-1, 1]) add(bench, put(box(0.04, 0.05, BD - 0.18, M.steel, 0.006), BX + sx * (BL / 2 - 0.12), 0.2, BZ));
for (let i = 0; i < 7; i++) add(bench, put(box(0.27, 0.025, BD - 0.22, M.oakZ, 0.004), BX - 1.0 + i * 0.335, 0.235, BZ));
const Y = BTOP + 0.001;
// ---- the inbox: letters in three piles (letters.js)
const letters = createLetters({ bench, camera, M, BX, BZ, Y, action, animate: (...a) => animate(...a), kick: () => kick(), shadows: () => shadowsDirty(), reduced: () => reduced(), hooks: { suggest: (id, a) => suggest(id, a), toast: (a, b) => toast(a, b), mode: () => mode, view: () => goTo('letter'), back: () => goTo('bench'), all: () => { goTo('bench'); setTimeout(openInbox, 300); }, changed: () => { countMail(); updateClock(); focus.recount(); }, zoned: (g) => zone('bench', g) } });
const tray = letters.tray, piles = letters.piles; const updateTray = () => letters.update(mode);
// ---- three project blocks for the current mode
const slotPos = [0, 1, 2].map((i) => new THREE.Vector3(BX - 0.1 + i * 0.255, Y, BZ + 0.08));
const blockObjs = slotPos.map((p, i) => {
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = (i - 1) * 0.04;
  const bc = blockCanvas(); const top = std({ map: bc.t, roughness: 0.55 });
  add(g, put(mesh(new THREE.BoxGeometry(0.23, 0.055, 0.23), [M.oakLight, M.oakLight, top, M.oakLight, M.oakLight, M.oakLight]), 0, 0.0275, 0));
  const ledM = std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2 });
  add(g, put(box(0.18, 0.008, 0.004, ledM), 0, 0.028, 0.116));
  g.userData.block = { i, bc, ledM }; bench.add(g); actions.push(g); return g;
});
function paintBlocks() {
  blocksFor(mode).forEach((b, i) => {
    const g = blockObjs[i]; drawBlock(g.userData.block.bc, b, mode, i);
    const col = new THREE.Color(stateColor(b, MODE_INFO[mode].color));
    g.userData.block.ledM.color.copy(col); g.userData.block.ledM.emissive.copy(col); g.userData.block.ledM.emissiveIntensity = b.state === 'idle' ? 0.25 : 2.2;
    g.userData.blockData = b; g.userData.action = { title: b.title, sub: '→ ' + (b.next_action || '') + ' · click to open' };
  });
  kick();
}
// ---- mode keys
const keyTex = {}; MODES.forEach((m) => { keyTex[m] = [keyCanvas(m, false), keyCanvas(m, true)]; });
const keyObjs = MODES.map((m, i) => {
  const top = std({ map: keyTex[m][0], roughness: 0.5 });
  const k = put(mesh(new THREE.BoxGeometry(0.12, 0.03, 0.06), [M.oakLight, M.oakLight, top, M.oakLight, M.oakLight, M.oakLight]), BX - 0.62 + i * 0.135, Y + 0.015, BZ + 0.28);
  k.userData.top = top; k.userData.modeKey = m; k.userData.action = { title: MODE_INFO[m].label + ' mode', sub: 'swaps the three blocks · key ' + m[0].toUpperCase() };
  bench.add(k); actions.push(k); return k;
});
function paintKeys() { keyObjs.forEach((k, i) => { const on = MODES[i] === mode; k.userData.top.map = keyTex[MODES[i]][on ? 1 : 0]; k.userData.top.needsUpdate = true; k.position.y = Y + (on ? 0.007 : 0.015); }); kick(); }
// ---- today: the date, three things to tick off, and the week (daystand.js)
const day = createStand({ M, animate: (...a) => animate(...a), shadows: () => shadowsDirty(), reduced: () => reduced(), single: () => level() === 1 }); const stand = day.group; put(stand, BX + 0.84, Y, BZ - 0.2, 0, -0.34); bench.add(stand); action(stand, 'Today', '');
const todayList = () => (level() === 1 ? (lsGet('oneThing', '') ? [{ t: lsGet('oneThing', '') }] : []) : DAY.today().items);
const clock = createClock({ mats: M, kick: () => kick(), animate: (...a) => animate(...a), reduced: () => reduced(), onDone: (t) => { chime(); toast('Time’s up', t.total + ' minutes' + (t.label ? ' · ' + t.label : '')); APP?.notify?.('Time’s up', t.total + ' minutes' + (t.label ? ', ' + t.label : '')); renderTimer(); updateClock(); }, onChange: () => { renderTimer(); updateClock(); syncFocus(); } });
put(clock.group, BX - 0.98, Y, BZ - 0.325, 0, 0.1); clock.group.scale.setScalar(1.3); bench.add(clock.group); action(clock.group, 'Clock · set a timer', '');
// a running timer means focus: the lamp comes on over one card
function task() { const r = P.room(focusOn), b = blocksFor(mode).filter((x) => x.state !== 'done').sort((p, q) => (q.state === 'needs_you') - (p.state === 'needs_you'))[0]; if (r) return { title: r.next || r.left || r.name, of: r.next || r.left ? r.name : '', color: P.floorOf(r.floor).color, steps: TH.forRoom(r.id).slice(0, 3).map((x) => x.text) }; if (level() < 3) { const w = onTheBench(); return { title: w.now, of: w.of, color: '#1a8f7d', steps: [] }; } const l = clock.label(); if (l && l !== 'Focus') return { title: l, of: '', color: '#2450cf', steps: [] }; const f = DAY.first(); if (f) { const q = f.from && P.room(f.from); return { title: f.t, of: q?.name || '', color: q ? P.floorOf(q.floor).color : '#1a8f7d', steps: [] }; } return b ? { title: b.next_action || b.title, of: b.next_action ? b.title : '', color: MODE_INFO[mode].color, steps: [] } : { title: 'One thing', of: '', color: '#1a8f7d', steps: [] }; }
// with less on your plate the board shows one thing: what you wrote, or the next step of the project you touched last
function onTheBench() { if (level() === 1) return { now: lsGet('oneThing', '') || 'Tap to write your one thing', next: '', of: '' }; const r = P.works().filter((x) => x.state !== 'done' && x.next).sort((a, b) => P.lastTouch(b) - P.lastTouch(a)); return { now: r[0]?.next || 'Pull a drawer and write the next step', next: r[1]?.next || '', of: r[0]?.name || '' }; }
let focusWas = false; function syncFocus() { const on = clock.running() && lsGet('focusDark', true); if (on === focusWas) return; focusWas = on; if (!on) focusOn = ''; focus.set(on, on ? task() : null); if (started) { closing.check(); setTimeout(() => pet.check(), 60); } if (on && started && !mats.state.id && ['room', 'bench'].includes(view) && !plan.state.open) goTo('card'); if (!on && view === 'card' && !closing.mode()) goTo('bench'); }
// ---- a companion that floats about the room (pet.js). Where it may hover, and what it does there
const STOPS = { rug: { p: [1.5, 0.16, 0.35] }, left: { p: [-1.62, 0.2, 0.28] }, board: { p: [2.12, 0.5, -0.7], look: [3.1, 1.5, -0.9], carry: 'marker' }, books: { p: [-2.02, 0.62, -1.02], carry: 'book' }, wall: { p: [-1.32, 1.12, -2.35] }, plant: { p: [1.86, 0.62, -2.3] }, bench: { p: [1.5, 0.72, -2.55], eye: [0.32, 2.02, -0.12] }, sheet: { p: [2.42, 0.72, 0.68], eye: [0.9, 1.62, -0.55], carry: 'marker' }, shelf: { p: [-2.5, 0.62, -1.1], eye: [-1.1, 1.44, -2.1], carry: 'book' }, dreams: { p: [1.5, 0.92, -2.3], eye: [0.1, 1.95, -0.3] }, nap: { p: [1.1, 0.46, -2.6], eye: [0.15, 1.64, -0.46] }, away: { p: [0.2, 0.3, 2.6] } };
const NARROW = innerWidth < innerHeight * 0.8; if (NARROW) { STOPS.rug.p = [0.52, 0.16, 0.5]; STOPS.left.p = [-0.52, 0.2, 0.4]; STOPS.plant.p = [0.5, 0.3, -0.4]; } // on a phone it stays where you can see it
const comes = (v) => COMES[v] || (v === 'room' ? '' : 'away'), COMES = { bench: 'bench', board: 'sheet', shelf: 'shelf', wall: 'dreams', card: 'nap', clock: 'bench', today: 'bench' };
const dayDone = () => { const l = todayList(); return l.length > 0 && l.every((q) => q.done); }, lettersNow = () => store.items.filter((i) => i.sug || i.source === 'muri' || i.source === 'tool').length;
const pet = createPet({ room, stops: STOPS, roam: NARROW ? ['rug', 'left', 'plant'] : ['rug', 'left', 'board', 'books', 'wall', 'plant'], camera: () => cam(), action, kick: () => kick(), shadows: () => shadowsDirty(), reduced: () => reduced(), hooks: { shown: () => pet.check(), letters: lettersNow, done: dayDone, sleepy: () => clock.running() || new Date().getHours() < 5, say: petSays, first: () => DAY.first()?.t || '', light: () => (focus.state.on ? 0.3 : 0.5 + 0.5 * amb), beat: () => (MU.music.on ? MU.levels().bass + 0.001 : 0), carry: () => ({ build: 'laptop', sell: 'phone', create: 'camera', ops: 'list' })[mode] } });
function petSays() { // the one thing worth telling now
  const n = lettersNow(), w = store.items.filter((i) => i.kind === 'reply').length, f = DAY.first(), ex = P.works().find((r) => r.mat?.kind === 'study' && r.mat.exam?.d && SAY.daysTo(r.mat.exam.d) >= 0 && SAY.daysTo(r.mat.exam.d) <= 14);
  if (clock.running()) return { t: 'Shh. ' + mmss(clock.left()) + ' left.' }; if (n && level() > 1) return { t: n === 1 ? 'There’s a letter for you.' : `There are ${n} letters for you.`, s: 'Tap to read', act: ['go', 'inbox'] }; if (dayDone()) return { t: 'All done for today. Well done.' };
  if (ex) { const d = SAY.daysTo(ex.mat.exam.d), t = ex.mat.exam.t || 'the exam'; return { t: d === 0 ? `${t} is today. You’ve got this.` : d === 1 ? `${t} is tomorrow.` : `${d} days to ${t}.`, s: 'Tap for your subjects', act: ['mat', ex.id] }; }
  if (w && level() > 1) return { t: `${w} ${w === 1 ? 'person waits' : 'people wait'} for a reply.`, s: 'Tap to answer', act: ['go', 'inbox'] }; return f ? { t: 'First: ' + f.t, s: 'Tap for 50 minutes on it', act: ['timer', 50] } : { t: 'What are we doing today?', s: 'Tap to write it', act: ['go', 'today'] };
}
const gazeAt = (x, y) => { const r = aim(x, y).ray; pet.gaze(r.origin.clone().addScaledVector(r.direction, Math.max(0.5, r.origin.distanceTo(pet.group.position) * 0.45))); }; // it looks at your pointer
function petMoved(now) { const k = pet.frame(now, sc === 'room' && (view === 'room' || !!COMES[view]) && !document.hidden && !SHOT, power.battery); if (k > 1 && !power.battery) renderer.shadowMap.needsUpdate = true; return k; }
let sayT = 0; const sayEl = $('#say'); function hush() { sayEl.classList.remove('on'); clearTimeout(sayT); }
function speak(w) { if (!w) return; sayEl.innerHTML = escH(w.t) + (w.s ? `<small>${escH(w.s)}</small>` : ''); sayEl.onclick = () => { hush(); if (w.act) act(w.act); }; sayEl.classList.add('on'); placeSay(); clearTimeout(sayT); sayT = setTimeout(hush, 6500); }
function placeSay() { if (!sayEl.classList.contains('on')) return; const p = project(sc === 'den' ? den.over() : pet.over()), r = sayEl.offsetWidth / 2; sayEl.style.transform = `translate(${Math.max(8, Math.min(innerWidth - r * 2 - 8, p.x - r))}px, ${Math.max(8, p.y - sayEl.offsetHeight - 6)}px)`; }
function updateClock() { day.paint(todayList()); pet.check(); }
// ---- the sales ledger (ledger.js), pencils, mug
const ledger = createLedger({ bench, M, BX, BZ, Y, action, animate: (...a) => animate(...a), kick: () => kick(), shadows: () => shadowsDirty(), reduced: () => reduced(), hooks: { clear: (on) => clear('ledger', on), changed: () => started && bar2() } });
const cup = new THREE.Group(); put(cup, BX + 0.5, Y, BZ + 0.26); bench.add(cup);
add(cup, put(cyl(0.045, 0.04, 0.11, M.ceramic), 0, 0.055, 0));
for (let i = 0; i < 6; i++) add(cup, put(cyl(0.0045, 0.0045, 0.19, std({ color: [0xe3b23c, 0x2d6cdf, 0xd04a3e, 0x2a2a2a][i % 4], roughness: 0.5 }), 8), (Math.random() - 0.5) * 0.04, 0.12, (Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3));
const mug = put(cyl(0.042, 0.042, 0.095, std({ color: 0x3f6f73, roughness: 0.35 })), BX + 0.68, Y + 0.0475, BZ + 0.24); bench.add(mug);
// ---- blueprint crate: one roll per diagram
const crate = new THREE.Group(); put(crate, BX + BL / 2 + 0.3, 0, BZ + 0.08, 0, -0.2); bench.add(crate);
add(crate, put(box(0.38, 0.02, 0.36, M.oak, 0.004), 0, 0.01, 0));
for (const [x, z, w, d] of [[0, 0.17, 0.38, 0.02], [0, -0.17, 0.38, 0.02], [0.18, 0, 0.02, 0.32], [-0.18, 0, 0.02, 0.32]]) for (const y of [0.07, 0.19, 0.31]) add(crate, put(box(w, 0.09, d, M.oak, 0.003), x, y, z));
for (const [x, z] of [[0.18, 0.17], [-0.18, 0.17], [0.18, -0.17], [-0.18, -0.17]]) add(crate, put(box(0.03, 0.38, 0.03, M.oakZ, 0.004), x, 0.19, z));
const rollMat = std({ map: T('blueprint.jpg'), roughness: 0.75 }); const capMat = std({ color: 0xdfe8f5, roughness: 0.7 });
let rollObjs = [];
function updateRack() {
  rollObjs.forEach((r) => { crate.remove(r); actions.splice(actions.indexOf(r), 1); }); rollObjs = [];
  store.blueprints.slice(0, 9).forEach((b, i) => {
    const r = new THREE.Group(); const cx = ((i % 3) - 1) * 0.1, cz = (Math.floor(i / 3) - 1) * 0.1; const h = 0.7 + ((i * 37) % 10) / 60;
    put(r, cx, 0.02, cz, Math.sin(i * 2.1) * 0.09, 0, Math.cos(i * 1.7) * 0.09);
    add(r, put(cyl(0.032, 0.032, h, [rollMat, capMat, capMat], 20), 0, h / 2, 0));
    const tag = put(plane(0.1, 0.038, std({ map: tagCanvas(b.title), roughness: 0.85, side: THREE.DoubleSide }), { cast: false, recv: true }), 0, h - 0.08, 0.034, 0, -0.5, (i % 2 ? 1 : -1) * 0.12);
    add(r, tag, put(cyl(0.001, 0.001, 0.05, M.black, 4), 0, h - 0.045, 0.033));
    r.userData.blueprint = b; r.userData.action = { title: 'Blueprint · ' + b.title, sub: (b.project || '') + ' · click to unroll' };
    crate.add(r); actions.push(r); rollObjs.push(r);
  });
  zone('bench', bench); kick();
}
// pendant lamp
const lamp = new THREE.Group(); put(lamp, BX, 0, BZ); room.add(lamp);
add(lamp, put(cyl(0.004, 0.004, 0.14, M.black, 6), 0, RH - 0.07, 0));
const shadeG = new THREE.CylinderGeometry(0.05, 0.21, 0.2, 40, 1, true);
add(lamp, put(mesh(shadeG, M.shade, { cast: false, recv: false }), 0, RH - 0.23, 0));
add(lamp, put(mesh(new THREE.SphereGeometry(0.045, 24, 16), M.bulb, { cast: false, recv: false }), 0, RH - 0.29, 0));
const lampLight = new THREE.PointLight(0xffd29a, 3.2, 4.5, 2); lampLight.position.set(BX, RH - 0.56, BZ); scene.add(lampLight);
zone('bench', bench);

/* ---------------- CORK BOARD: aspirations & motivation ---------------- */
const cork = new THREE.Group(); put(cork, 0.1, 1.78, BACK + 0.012); room.add(cork);
const CW = 2.3, CH = 1.34;
add(cork, put(box(CW, CH, 0.02, M.cork), 0, 0, 0.01));
for (const [x, y, w, h] of [[0, CH / 2 + 0.028, CW + 0.11, 0.056], [0, -CH / 2 - 0.028, CW + 0.11, 0.056], [-CW / 2 - 0.028, 0, 0.056, CH], [CW / 2 + 0.028, 0, 0.056, CH]]) add(cork, put(box(w, h, 0.045, M.oak, 0.006), x, y, 0.022));
const wall = createWall({ cork, CW, CH, M, T, flat: LINES, animate: (...a) => animate(...a), kick: () => kick(), shadows: () => shadowsDirty(), reduced: () => reduced(), aim: (x, y) => aim(x, y), phone: PHONE, hooks: { toast: (a, b) => toast(a, b), changed: () => started && bar2() } });
zone('wall', cork);

/* ---------------- WHITEBOARD ---------------- */
const wb = new THREE.Group(); put(wb, RW / 2 - 0.016, 1.62, -0.55, 0, -Math.PI / 2); room.add(wb);
const WBW = 2.6, WBH = 1.5;
const wbSurface = put(plane(WBW, WBH, new THREE.MeshPhysicalMaterial({ map: null, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12 }), { cast: false, recv: true }), 0, 0, 0.012); add(wb, wbSurface);
add(wb, put(box(WBW, WBH, 0.012, M.trim), 0, 0, 0.004));
for (const [x, y, w, h] of [[0, WBH / 2 + 0.016, WBW + 0.064, 0.032], [0, -WBH / 2 - 0.016, WBW + 0.064, 0.032], [-WBW / 2 - 0.016, 0, 0.032, WBH], [WBW / 2 + 0.016, 0, 0.032, WBH]]) add(wb, put(box(w, h, 0.03, M.alu, 0.004), x, y, 0.015));
add(wb, put(box(WBW * 0.8, 0.02, 0.07, M.alu, 0.004), 0, -WBH / 2 - 0.045, 0.045));
[0x2b5fd9, 0xc8392f, 0x1f2329, 0x2a9a60].forEach((c, i) => add(wb, put(cyl(0.01, 0.01, 0.13, std({ color: c, roughness: 0.4 }), 12), -0.6 + i * 0.17, -WBH / 2 - 0.025, 0.05, 0, 0, Math.PI / 2)));
add(wb, put(box(0.14, 0.035, 0.05, std({ color: 0x2a2a2a, roughness: 0.8 }), 0.006), 0.55, -WBH / 2 - 0.018, 0.05));
zone('board', wb);

/* ---------------- SHELVES: works, hobbies, side hustles ---------------- */
const shelf = new THREE.Group(); room.add(shelf);
const SX = -RW / 2 + 0.22, SZ = -2.15, SL = 1.46;
for (const dz of [-SL / 2 + 0.02, SL / 2 - 0.02]) for (const dx of [-0.18, 0.18]) add(shelf, put(box(0.032, 1.18, 0.032, M.steel, 0.004), SX + dx, 0.59, SZ + dz));
for (const y of [0.16, 0.6, 1.04]) { add(shelf, put(box(0.42, 0.03, SL, M.oakZ, 0.005), SX, y, SZ)); add(shelf, put(box(0.02, 0.03, SL, M.steel), SX + 0.2, y - 0.03, SZ)); }
// bottom: bins + basket
add(shelf, put(box(0.36, 0.26, 0.44, M.plastic, 0.03), SX, 0.305, SZ - 0.4));
add(shelf, put(box(0.36, 0.24, 0.42, M.basket, 0.02), SX, 0.295, SZ + 0.15));
add(shelf, put(box(0.34, 0.2, 0.18, std({ color: 0x9aa6ad, roughness: 0.5 }), 0.02), SX, 0.275, SZ + 0.52));
// middle: binders (left-off projects) + books
const bookCols = [0x7a4a3a, 0x3a4f6a, 0xd2b48c, 0x2f4f4f, 0x8b6b4a, 0x555b62];
// games, artifacts and records: the first two face out, the rest show their spines
const caseGroup = new THREE.Group(); shelf.add(caseGroup); let caseObjs = [];
function updateCases() {
  caseObjs.forEach((o) => { caseGroup.remove(o); const i = actions.indexOf(o); if (i >= 0) actions.splice(i, 1); o.traverse((m) => { if (m.isMesh) { [].concat(m.material).forEach((x) => { x.map?.dispose(); x.dispose(); }); m.geometry.dispose(); } }); }); caseObjs = [];
  const all = P.things(); let z = SZ - 0.25; [...all.slice(0, 7), null].forEach((t, i) => {
    const out = i < 2 && t; const plain = std({ color: t ? t.color : 0xe9e6df, roughness: 0.45 }); const tx = (c) => { const k = new THREE.CanvasTexture(c); k.colorSpace = THREE.SRGBColorSpace; k.anisotropy = aniso; return std({ map: k, roughness: 0.4 }); };
    const faceM = t ? tx(out ? caseCanvas(t) : spineCanvas(t)) : plain; const g = mesh(new THREE.BoxGeometry(out ? 0.024 : 0.19, 0.27, out ? 0.192 : 0.03), [faceM, plain, plain, plain, plain, plain]);
    const w = out ? 0.2 : 0.036; put(g, out ? SX + 0.1 : SX + 0.02, 0.615 + 0.135, z + w / 2, 0, 0, out ? 0.1 : 0); z += w + (out ? 0.008 : 0.001); g.userData.home = g.position.clone(); g.userData.thing = t ? t.id : '+'; caseGroup.add(action(g, t ? t.title : 'Add something to the shelf', '')); caseObjs.push(g);
  });
  zone('shelf', shelf); shadowsDirty();
}
const pot1 = put(cyl(0.07, 0.055, 0.12, M.ceramic), SX, 0.675, SZ + 0.45); add(shelf, pot1);
add(shelf, put(pothos(14, 0.05, 0.22), SX, 0.735, SZ + 0.45));
// top: MIDI keyboard + speakers (music)
const kb = put(mesh(new THREE.BoxGeometry(0.26, 0.05, 0.64), [M.black, M.black, std({ map: T('keys.jpg', { rot: Math.PI / 2 }), roughness: 0.35 }), M.black, M.black, M.black]), SX, 1.08, SZ - 0.05);
shelf.add(action(kb, 'MIDI keyboard', 'hobby · phonk sessions'));
const cones = []; for (const dz of [-0.53, 0.42]) { const s = put(box(0.17, 0.24, 0.16, std({ color: 0x1f2022, roughness: 0.6 }), 0.012), SX, 1.175, SZ + dz); shelf.add(action(s, 'Speakers · play music', '')); s.userData.music = 1; const c = put(cyl(0.05, 0.05, 0.01, std({ color: 0x3a3b3e, roughness: 0.4 }), 24), SX + 0.087, 1.15, SZ + dz, 0, 0, Math.PI / 2); cones.push(c); add(shelf, c); }
const lava = lavaLamp(M); put(lava.group, SX + 0.02, 1.056, SZ + 0.63); shelf.add(action(lava.group, 'Lava lamp · play music', '')); lava.group.userData.music = 1;
// wall shelves
const WSX = -RW / 2 + 0.15, WSZ = -2.15;
for (const y of [1.62, 2.06]) {
  add(shelf, put(box(0.3, 0.035, 1.5, M.oakZ, 0.006), WSX, y, WSZ));
  for (const dz of [-0.6, 0.6]) add(shelf, put(box(0.24, 0.12, 0.022, M.steel), WSX - 0.02, y - 0.075, WSZ + dz));
}
// your projects: open boxes are running, taped ones are finished, binders below are what you left off
const projGroup = new THREE.Group(); shelf.add(projGroup); let projObjs = [];
const ctex = (c, r = 0.8) => { const k = new THREE.CanvasTexture(c); k.colorSpace = THREE.SRGBColorSpace; k.anisotropy = aniso; return std({ map: k, roughness: r }); };
function fitFont(x, t, max, s, f) { do { x.font = f.replace('$', s); s -= 2; } while (x.measureText(t).width > max && s > 12); return s + 2; }
function labelFor(r) { const c = document.createElement('canvas'); c.width = 420; c.height = 190; const x = c.getContext('2d'); x.fillStyle = '#fbf8f0'; x.fillRect(0, 0, 420, 190); const f = P.floorOf(r.floor); x.fillStyle = f.color; x.fillRect(0, 0, 420, 26); x.fillStyle = '#1b1d22'; const s = fitFont(x, r.name, 376, 70, '400 $px "Archivo Black"'); x.fillText(r.name, 22, 54 + s * 0.8); x.font = '700 24px "Space Grotesk"'; x.fillStyle = r.state === 'needs_you' ? '#c2560c' : '#5b626b'; const has = P.inside(r.id).length; x.fillText(r.side ? 'Side hustle' : has ? has + (has === 1 ? ' thing inside' : ' things inside') : P.STATES[r.state], 22, 166); if (r.side) { x.fillStyle = '#ffc531'; x.fillRect(0, 26, 420, 10); } return c; }
function binderFor(r) { const c = document.createElement('canvas'); c.width = 100; c.height = 470; const x = c.getContext('2d'); const f = P.floorOf(r.floor); x.fillStyle = f.color; x.fillRect(0, 0, 100, 470); x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, 0, 100, 470); x.fillStyle = '#fbf8f0'; x.fillRect(14, 40, 72, 300); x.save(); x.translate(50, 326); x.rotate(-Math.PI / 2); x.fillStyle = '#1b1d22'; const s = fitFont(x, r.name, 270, 44, '400 $px "Archivo Black"'); x.fillText(r.name, 0, s * 0.36); x.restore(); x.fillStyle = '#fbf8f0'; x.beginPath(); x.arc(50, 400, 24, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.arc(50, 400, 13, 0, 7); x.fill(); return c; }
function updateProjects(pop) {
  projObjs.forEach((o) => { projGroup.remove(o); const i = actions.indexOf(o); if (i >= 0) actions.splice(i, 1); o.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); [].concat(q.material).forEach((x) => { if (x.map && x.map.isCanvasTexture) { x.map.dispose(); x.dispose(); } }); } }); }); projObjs = [];
  const inDrawers = new Set(lsGet('drawersPinned', false) ? mats.ids().flatMap((x) => [x, ...(P.room(x)?.mat?.parts || [])]) : []); const all = P.rooms().filter((r) => !r.special && !inDrawers.has(r.id) && !P.boxOf(r)); const rank = { needs_you: 0, on: 1, done: 2 }; const boxes = all.filter((r) => r.state !== 'off' || r.side).sort((p, q) => !!q.side - !!p.side || rank[p.state] - rank[q.state] || P.lastTouch(q) - P.lastTouch(p)).slice(0, 6), left = all.filter((r) => r.state === 'off' && !r.side).sort((p, q) => P.lastTouch(q) - P.lastTouch(p)).slice(0, 5);
  const n = Math.max(4, boxes.length), bw = Math.min(0.32, 1.42 / n - 0.018); boxes.forEach((r, i) => {
    const g = new THREE.Group(); put(g, WSX + 0.005, 1.6375, WSZ + 0.7 - (i + 0.5) * (1.42 / n)); const h = r.state === 'done' ? 0.19 : 0.17; add(g, put(box(0.27, h, bw, M.kraft, 0.008), 0, h / 2, 0)); const lw = bw * 0.84; add(g, put(mesh(new THREE.PlaneGeometry(lw, lw * 0.452), ctex(labelFor(r)), { cast: false }), 0.1362, h * 0.52, 0, 0, Math.PI / 2));
    if (r.state === 'done') add(g, put(box(0.275, 0.004, 0.045, std({ color: 0xb9935f, roughness: 0.6 })), 0, h + 0.001, 0)); else { const lid = put(new THREE.Group(), -0.13, h, 0, 0, 0, 0.62); add(lid, put(box(0.27, 0.012, bw + 0.006, M.kraft, 0.004), 0.135, 0.006, 0)); g.add(lid); for (let k = 0; k < 3; k++) add(g, put(box(0.004, 0.1, bw * 0.72, M.paper), 0.03 + k * 0.035, h + 0.005, (k - 1) * 0.01, 0, 0, -0.12 + k * 0.05)); if (r.state === 'needs_you') add(g, put(mesh(new THREE.SphereGeometry(0.013, 16, 12), std({ color: 0xff8a1f, emissive: 0xff7a10, emissiveIntensity: 1.6 })), 0.137, h - 0.02, bw / 2 - 0.024)); }
    g.userData.project = r.id; projGroup.add(action(g, r.name + (r.next ? ' · ' + r.next : ''), '')); projObjs.push(g);
  });
  left.forEach((r, i) => { const plain = std({ color: P.floorOf(r.floor).color, roughness: 0.6 }); plain.color.multiplyScalar(0.8); const g = put(mesh(new THREE.BoxGeometry(0.3, 0.33, 0.066), [ctex(binderFor(r), 0.6), plain, plain, plain, plain, plain]), SX, 0.615 + 0.165, SZ - 0.64 + i * 0.07); g.userData.project = r.id; projGroup.add(action(g, r.name + ' · left off', '')); projObjs.push(g); });
  zone('shelf', shelf); if (pop) { const o = projObjs.find((q) => q.userData.project === pop); if (o) animate(reduced() ? 1 : 520, (k) => o.scale.setScalar(Math.max(0.01, backOut(k)))); } shadowsDirty();
}
// hobbies: camera, arduino, gold sculpture, plant, books
const camG = new THREE.Group(); put(camG, WSX, 2.078, WSZ - 0.5, 0, 0.5); shelf.add(action(camG, 'Camera', 'hobby · reels'));
add(camG, put(box(0.13, 0.085, 0.075, M.black, 0.01), 0, 0.0425, 0));
add(camG, put(cyl(0.032, 0.035, 0.07, std({ color: 0x232426, roughness: 0.35, metalness: 0.3 }), 24), 0.095, 0.042, 0, 0, 0, Math.PI / 2));
const ard = put(mesh(new THREE.BoxGeometry(0.008, 0.07, 0.093), [std({ map: T('pcb.jpg', { rot: Math.PI / 2 }), roughness: 0.5 }), M.black, M.black, M.black, M.black, M.black]), WSX + 0.03, 2.115, WSZ - 0.055, 0, 0, 0.25);
const slate = clapper({ small: true }); slate.root.scale.setScalar(0.235); put(slate.root, WSX - 0.03, 2.078, WSZ - 0.245, 0, Math.PI / 2 - 0.12); slate.open(0.55); slate.root.userData.film = 1; shelf.add(action(slate.root, 'Film desk · make a film from one idea', ''));
shelf.add(action(ard, 'Arduino · circuits', 'hobby · LTspice and Arduino IDE'));
const ico = put(mesh(new THREE.IcosahedronGeometry(0.075, 0), M.gold), WSX, 2.155, WSZ + 0.08, 0.3, 0.6, 0); shelf.add(action(ico, 'Blender sculpture', 'hobby · .glb models'));
add(shelf, put(cyl(0.06, 0.05, 0.11, M.terracotta), WSX, 2.133, WSZ + 0.36));
add(shelf, put(pothos(18, 0.045, 0.32), WSX, 2.19, WSZ + 0.36));
const stack = new THREE.Group(); for (let i = 0; i < 4; i++) add(stack, put(box(0.2, 0.035, 0.27, std({ color: bookCols[i + 1], roughness: 0.7 }), 0.003), WSX, 2.096 + i * 0.036, WSZ + 0.6, 0, (Math.random() - 0.5) * 0.2, 0)); stack.userData.library = 1; shelf.add(action(stack, 'Library · your books', ''));
// a football by the shelves
const BALL = new THREE.Vector3(SX + 0.5, 0.12, SZ + 1.05); const ball = mesh(new THREE.SphereGeometry(0.12, 40, 28), std({ map: ballTexture(), roughness: 0.42 })); ball.position.copy(BALL); ball.rotation.set(0.4, 0.3, 0); room.add(ball); ball.userData.ball = 1; action(ball, 'Football · keep it up', ''); ball.userData.zone = 'shelf';
zone('shelf', shelf);

/* ---------------- WALL GRAPHICS (Customize changes them) ---------------- */
let custom = getCustom();
const murals = new THREE.Group(); room.add(murals);
function decal(t, w, h) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: t, transparent: !LINES, ...(LINES ? { defines: { MURAL: '' } } : {}), roughness: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.receiveShadow = true; return m; }
function applyMurals() {
  murals.children.slice().forEach((m) => { murals.remove(m); m.material.map?.dispose(); m.material.dispose(); m.geometry.dispose(); });
  const H = RH - 0.1, LW = 1.88, BW = 1.78, light = (o) => { const n = parseInt(String(o.ink).slice(1), 16), l = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; return isDark() && !LINES && l < 0.45 ? { ...o, ink: '#efe9de' } : o; };
  if (custom.corner.on) {
    const t = cornerMural(custom.corner, LW, BW, H);
    murals.add(put(decal(t.left, LW, H), -RW / 2 + 0.004, 0.1 + H / 2, BACK + LW / 2, 0, Math.PI / 2));
    murals.add(put(decal(t.back, BW, H), -RW / 2 + BW / 2, 0.1 + H / 2, BACK + 0.004));
  }
  if (custom.words.on) murals.add(put(decal(wordsMural(light(custom.words), 1.3, 2.2), 1.3, 2.2), 2.27, 1.6, BACK + 0.004));
  if (custom.quote.on) { const w = 3.05, h = 1.94; murals.add(put(decal(quoteFrame(light(custom.quote), w, h, [0.345, 0.325, 2.41, 1.45]), w, h), 0.075, 2.83 - h / 2, BACK + 0.005)); }
  kick();
}

// floor plant (front-right)
const fp = new THREE.Group(); put(fp, RW / 2 - 0.3, 0, BACK + 0.5); room.add(fp);
add(fp, put(cyl(0.21, 0.17, 0.42, M.terracotta), 0, 0.21, 0));
add(fp, put(cyl(0.2, 0.2, 0.02, std({ color: 0x3b2a1e, roughness: 1 })), 0, 0.41, 0));
add(fp, fiddle());
// the rug, with Muri's name woven in, and a fringe at both ends
const rug = new THREE.Group(); put(rug, 0.12, 0, -0.06, 0, 0.03); room.add(rug); { const edge = std({ color: 0xc9242a, roughness: 0.98 }), top = std({ map: T('rug.webp'), normalMap: T('rug_n.webp', { srgb: false }), normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.97, ...(LINES ? { defines: { MURAL: '' } } : {}) }); rug.add(put(mesh(new THREE.BoxGeometry(2.9, 0.014, 1.64), [edge, edge, top, edge, edge, edge], { cast: false }), 0, 0.007, 0)); const threads = []; for (const s of [-1, 1]) for (let i = 0; i < 58; i++) threads.push(new THREE.BoxGeometry(0.075, 0.004, 0.009).rotateY(Math.sin(i * 12.9) * 0.22).translate(s * 1.485, 0.004, -0.8 + (i / 57) * 1.6)); rug.add(mesh(mergeGeometries(threads), std({ color: 0xefe5d0, roughness: 1 }), { cast: false })); }
// a stool at the bench
const stool = new THREE.Group(); put(stool, BX - 1.62, 0, BZ + 0.42, 0, 0.3); room.add(stool);
add(stool, put(cyl(0.19, 0.19, 0.04, M.oak, 40), 0, 0.68, 0));
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; add(stool, put(cyl(0.014, 0.018, 0.68, M.steel, 10), Math.cos(a) * 0.13, 0.34, Math.sin(a) * 0.13, Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12)); }
add(stool, put(mesh(new THREE.TorusGeometry(0.15, 0.008, 8, 40), M.steel), 0, 0.25, 0, Math.PI / 2));

/* ---------------- everything that never moves becomes a few big meshes: a third of the draw calls, same picture ---------------- */
function bakeStatic() {
  scene.updateMatrixWorld(true); const keep = new Set(); const mark = (o) => o.traverse((x) => keep.add(x));
  [...actions, wall.group, stand, mug, rug, clock.group, projGroup, caseGroup, murals, lava.group, ball, ...cones, ledger.root, cup, lamp, wbSurface, outside, glass, curtain, floor, crate].forEach(mark);
  const homes = new Map(Object.entries(zones).map(([k, g]) => [g, k])); const buckets = new Map(); const leafSet = new Set(leaves);
  room.traverse((m) => {
    if (!m.isMesh || keep.has(m) || Array.isArray(m.material) || m.material.transparent || !m.visible) return; let g = m.parent; while (g && !homes.has(g) && g !== room) g = g.parent; if (!g) return;
    const k = [g.uuid, m.material.uuid, m.castShadow, m.receiveShadow].join(); if (!buckets.has(k)) buckets.set(k, { g, mat: m.material, cast: m.castShadow, recv: m.receiveShadow, list: [] }); buckets.get(k).list.push(m);
  });
  const inv = new THREE.Matrix4(); leaves.length = 0;
  buckets.forEach((b) => {
    if (b.list.length < 2) { b.list.forEach((m) => leafSet.has(m) && leaves.push(m)); return; } inv.copy(b.g.matrixWorld).invert();
    const geos = b.list.map((m) => { const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); return q; });
    const G = mergeGeometries(geos, false); if (!G) return; const M2 = new THREE.Mesh(G, b.mat); M2.castShadow = b.cast; M2.receiveShadow = b.recv; M2.userData.zone = homes.get(b.g); b.list.forEach((m) => m.parent.remove(m)); geos.forEach((q) => q.dispose()); b.g.add(M2); if (leafSet.has(b.list[0])) leaves.push(M2);
  });
}
bakeStatic();

/* ---------------- your day on the bench: open windows, project mats, focus, closing time, radio, parcel, check-up ---------------- */
const unaction = (o) => { const i = actions.indexOf(o); if (i >= 0) actions.splice(i, 1); delete o.userData.action; };
const kit = { M, BX, BZ, Y, BTOP, bench, action, unaction, animate: (...a) => animate(...a), kick: () => kick(), shadows: () => shadowsDirty(), reduced: () => reduced() }; const tell = (a, b) => toast(a, b), inBench = (g) => zone('bench', g);
const winDo = async (what, h) => (APP?.winDo ? APP.winDo(what, h) : { ok: false, error: 'Only in the app' });
const wins = createWindows({ ...kit, hooks: { act: winDo, toast: tell, changed: () => mats.windows(), menu: APP?.windowMenu && ((h) => APP.windowMenu(h)), spot: (o) => project(o.getWorldPosition(new THREE.Vector3())) } });
const mats = createMats({ ...kit, wins, hooks: { clear: (on) => clear('mat', on), act: async (w, h) => { const r = await winDo(w, h); if (!r.ok) toast('Not opened', r.error); }, zoned: inBench, open: async (p) => { const r = await openTarget(p); if (!r.ok) toast('Not opened', r.msg); }, plan: (id) => unrollPlan(id), launch: (t) => launch(t), flip: (id, g) => { flip.open(P.room(id).mat.gallery, g.getWorldPosition(new THREE.Vector3())); goTo('flip', { force: true }); }, edit: (id) => openRoom(id, { mat: 1 }), part: (id) => rollOut(id), stage: (id, i) => { const q = P.room(id); P.saveRoom({ id, mat: { ...q.mat, stage: i } }); P.step(id, 'Now: ' + STAGES[i]); mats.redo(); }, diagram: (d) => { wboard.addPicture({ lib: d }); setDeck(false); }, write: (id) => closing.write(id, 'Where did you stop?', 'note'), start: (id) => { mats.starting(id); startProject(id); },
  folder: async (id) => { const r0 = P.room(id); if (r0.dir) { const x = await APP.openWith('folder', r0.dir); return x.ok ? undefined : toast('Not opened', x.error); } const d = await APP.pickFolder(''); if (!d) return; P.saveRoom({ id, dir: d, kit: (r0.kit || []).length ? r0.kit : ['folder'] }); mats.redo(); }, focus: (id) => { focusOn = id; clock.set(50, P.room(id)?.name || 'Focus'); } } });
let focusOn = '';
const flip = createFlip({ ...kit, hooks: { changed: () => started && bar2() } });
const focus = createFocus({ ...kit, scene, camera, renderer, post: () => composer, tray, phone: PHONE, flat: LINES, relight: () => { if (sc === 'room') lightRoom(amb); clock.glow(focus.state.k); document.body.classList.toggle('nite', LINES || focus.state.k > 0.5 || amb < 0.4); kick(); }, hooks: { waiting: () => letters.waiting(), matOut: () => !!mats.state.id, clear: (on) => clear('focus', on), toast: tell, zoned: inBench } });
const closing = createClosing({ ...kit, hooks: { clear: (on, wait) => (on || !wait ? clear('card', on) : setTimeout(() => clear('card', false), 1200)), go: (v) => goTo(v), busy: () => level() === 1 || start.busy() || start.touring() || clears.plan || plan.state.open || !!mats.state.id || mats.state.busy || focus.state.on, near: () => [mats.state.id, ...mats.ids()].filter(Boolean), saved: () => { roomsChanged(null); mats.redo(); refreshSheet(); }, closed: () => { goTo('card'); toast('See you tomorrow', 'This card will be standing here.'); }, start: (id) => { if (id && P.room(id)) rollOut(id); else goTo('bench'); }, toast: tell, zoned: inBench } });
const radio = createRadio({ ...kit, hooks: { volume: (v) => { if (APP?.volume) APP.volume(v); else MU.volume(v); } } }); put(radio.group, BX + 0.22, Y, BZ - 0.31, 0, -0.04); radio.group.scale.setScalar(0.95); bench.add(action(radio.group, 'Radio · volume, battery, Wi-Fi', ''));
const parcel = createParcel({ ...kit, parent: room, at: { x: stool.position.x, y: 0.701, z: stool.position.z, ry: 0.25 } });
const tag = createTag({ cork, M, x: 1.03, y: 0.235, action, kick: () => kick() });
DAY.fromDrawers(() => ADAPT.picks(mats.ids())); // today's three come from what's due, what matters and what's moving
const start = createStart({ ...kit, hooks: { clear: (on) => clear('start', on), go: (v) => goTo(v), zoned: inBench, drawers: () => mats.ids(), level: () => setLevel(), named: () => { roomsChanged(null); refresh(true); }, things: () => ({ box: wins.root, stand, lamp: focus.lamp, drawer: mats.fronts[0], tray, keys: keyObjs[0], crate }), done: () => { closing.check(); if (view !== 'room') goTo('room'); } } });
// how much is set out: 1 a few things, 2 a fair amount, 3 a lot
function setLevel() { const n = level(); CLEARS.level = n === 1 ? [ledger.root, tray, ...blockObjs, ...keyObjs, mats.cabinet, ...mats.fronts, crate] : n === 2 ? [...blockObjs, ...keyObjs, crate] : []; document.body.dataset.level = n; if (n === 1 && mats.state.id) rollUp(); clear('level', n < 3); updateClock(); updateHud(); }
function rollOut(id) { if (level() === 1) { visit(id); return Promise.resolve(); } if (plan.state.open) plan.close(true); if (sc !== 'room' || view !== 'mat') goTo('mat'); lsSet('mat', id); closing.check(); setTimeout(() => closing.check(), 50); return mats.open(id).then(() => { bar2(); mats.windows(); }); }
const homeOf = (id) => mats.ids().find((x) => x !== id && (P.room(x)?.mat?.parts || []).includes(id));
function rollUp() { lsSet('mat', ''); if (view === 'mat') goTo('bench'); return mats.close(); }
zone('bench', bench);

/* ---------------- post processing ---------------- */
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: perf.msaa });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(renderer.getPixelRatio());
const renderPass = new RenderPass(scene, camera); composer.addPass(renderPass); const drawn = LINES ? linesPass(renderer) : null; if (drawn) { composer.addPass(drawn); scene.background = null; [hemi, sun, winLight, frontFill, lampLight].forEach((l) => { l.visible = false; }); [outside, glass, curtain].forEach((o) => { o.visible = false; }); }
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.4, thickness: 1.4, scale: 1.15, samples: 16, distanceFallOff: 1.0 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
gtao.blendIntensity = 1.0;
const hideForAO = gtao.overrideVisibility.bind(gtao); gtao.overrideVisibility = () => { hideForAO(); if (gtao.scene === scene) leaves.forEach((l) => { l.visible = false; }); };
if (!LINES) composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.17, 0.6, 1.0);
if (!LINES) { composer.addPass(bloom); composer.addPass(new OutputPass()); }
gtao.enabled = perf.ao && sc !== 'library' && sc !== 'den'; bloom.enabled = perf.bloom;
if (batt) batt.addEventListener('chargingchange', () => { power.battery = !batt.charging || !!power.saver; if (perf.preset === 'auto') applyPerf(); });
function applyPerf() {
  perf = getPerf();
  renderer.setPixelRatio(pixelRatio()); composer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.samples = perf.msaa; t.dispose(); }
  if (sun.shadow.mapSize.x !== perf.shadow) { sun.shadow.mapSize.set(perf.shadow, perf.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  gtao.enabled = perf.ao && sc !== 'library' && sc !== 'den'; bloom.enabled = perf.bloom; renderer.shadowMap.needsUpdate = true; kick();
}

/* ---------------- light that follows the clock ---------------- */
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dayAt = (h) => Math.min(smooth(5.5, 7.6, h), 1 - smooth(17.2, 19, h));
function dayNow() { const q = new URLSearchParams(location.search).get('h'); if (isDark()) return 0; const m = lsGet('light', 'clock'); if (m === 'day') return 1; if (m === 'night') return 0; const d = new Date(); return dayAt(q ? Number(q) : d.getHours() + d.getMinutes() / 60); }
let amb = -1, ambGoal = 1; const C = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
function lightRoom(d) {
  amb = d; if (LINES) { document.body.classList.toggle('nite', true); drawn.m.uniforms.night.value = Math.max(focus.state.k * 0.9, (1 - d) * 0.45); return kick(); } const dusk = Math.max(0, 1 - Math.abs(d - 0.45) / 0.45);
  sun.intensity = 7.5 * d; sun.color.copy(C(0xffeccc, 0xffa765, dusk)); outside.material.color.copy(new THREE.Color(0.035, 0.05, 0.11).lerp(new THREE.Color(2.1, 2.1, 2.0), d)).lerp(new THREE.Color(1.5, 0.75, 0.45), dusk * 0.55);
  winLight.intensity = 0.55 + 6.45 * d; winLight.color.copy(C(0x7f9cf0, 0xeaf2ff, d)); hemi.intensity = 0.1 + 0.2 * d; hemi.color.copy(C(0x8fa4d8, 0xe8eff5, d)); scene.environmentIntensity = 0.075 + 0.145 * d; frontFill.intensity = 0.24 + 1.06 * d;
  document.body.classList.toggle('nite', (sc === 'house' ? dayNow() : d) < 0.4);
  lampLight.intensity = 3.2 + 3.4 * (1 - d); lampLight.decay = 2 - 0.8 * (1 - d); // at night it reaches the walls without washing out what lies right under it
  lampLight.distance = 4.5 + 3 * (1 - d); M.bulb.emissiveIntensity = 6 + 5 * (1 - d); scene.background.copy(C(0x141a2a, 0xdde3e6, d)); focus.dim({ sun, lampLight, bulb: M.bulb, winLight, hemi, frontFill, scene, outside });
}
const veil = () => { if (LINES) return; const d = isDark(); renderer.toneMappingExposure = d ? 0.86 : 1; M.plaster.color.set(d ? 0x5b626c : 0xffffff); M.ceiling.color.set(d ? 0x474d55 : 0xf4f2ee); M.trim.color.set(d ? 0x5a616a : 0xf6f5f1); }; veil(); onDark(() => { veil(); applyMurals(); deckSlide(); tickLight(true); }); // dark mode: night outside, charcoal walls, light letters on them
function tickLight(force) { const d = dayNow(); const party = MU.music.on && sc === 'room' ? 0.1 : 1; ambGoal = d * party; if (force) { lightRoom(ambGoal); if (houseUp) house.setDay(d); } kick(); }

/* ---------------- the House ---------------- */
const mailCount = () => (store.sample ? 0 : store.items.filter((i) => i.kind !== 'read').length);
const house = createHouse({ mats: { maple: M.oakLight }, env: scene.environment, phone: PHONE, getCustom, mailCount });
house.camera.aspect = innerWidth / innerHeight; house.camera.updateProjectionMatrix();
const library = createLibrary({ env: scene.environment, wood: M.walnut, phone: PHONE, animate: (...a) => animate(...a), kick: () => kick(), shadows: () => shadowsDirty(), reduced: () => reduced(), hooks: { changed: () => started && bar2() } });
const reader = createReader({ toast: (a, b) => toast(a, b), paper: (h, ok, w) => paper(h, ok, w), reduced: () => reduced(), changed: (f) => roomsChanged(f), closed: () => { document.body.classList.remove('reading'); library.closeBook(); bar2(); } });
// the film desk opens on top of the room (filmdesk.js). Its parts are only fetched when you first use it
let desk = null, desking = false; async function makeFilm(id) { if (desking) return; desking = true; try { if (view === 'shelf' && !reduced()) animate(420, (k) => slate.open(k < 0.55 ? 0.55 + k * 0.8 : Math.max(0, 1 - (k - 0.55) * 4))); if (!desk) { const m = await import('./filmdesk.js'); desk = m.createDesk({ toast: (a, b) => toast(a, b), paper: (h, ok, w) => paper(h, ok, w), reduced: () => reduced(), closed: () => { document.body.classList.remove('filming'); slate.open(0.55); kick(); } }); } closeAll(); await desk.open(id); document.body.classList.add('filming'); } catch (e) { console.warn('film desk', e); toast('The film desk didn’t open', e.message); } desking = false; }
const den = createDen({ env: scene.environment, renderer, canvas, kick: () => kick(), shadows: () => { renderer.shadowMap.needsUpdate = true; }, reduced: () => reduced(), wood: M.floor, hooks: { speak: (w) => speak(w), greet: () => petSays(), toast: (a, b) => toast(a, b), go: (s) => denGo(s), dark: () => isDark(), battery: () => power.battery, photo: async () => { sayEl.classList.remove('on'); renderNow(); const u = await new Promise((r) => canvas.toBlob(r, 'image/png')); if (!u) return; await saveFile('Picture ' + new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-') + '.png', u, 'image/png'); toast('Picture taken', APP ? 'It’s in Downloads.' : ''); } } });
function cam() { return sc === 'house' ? house.camera : sc === 'library' ? library.camera : sc === 'den' ? den.camera : camera; }
let houseUp = false; function buildHouse() { if (houseUp) return; houseUp = true; if (LINES) house.scene.background = null; house.layout(); house.setDay(dayNow()); house.liftTo('ops', true); setTimeout(() => house.liftTo('studio'), 900); }
function setScene(n) { sc = n; const h = n === 'house'; renderPass.scene = gtao.scene = h ? house.scene : n === 'library' ? library.scene : n === 'den' ? den.scene : scene; renderPass.camera = gtao.camera = cam(); gtao.enabled = perf.ao && n !== 'library' && n !== 'den'; renderer.shadowMap.needsUpdate = true; document.body.classList.toggle('inhouse', h); document.body.classList.toggle('nite', LINES || n === 'den' || (h ? dayNow() : amb) < 0.4); labelsEl.style.display = n !== 'room' ? 'none' : ''; }

/* ---------------- camera views: each says how much width it must show, so it also fits an upright phone ---------------- */
const V = {
  room: { pos: [0.08, 1.55, 4.05], at: [0.1, 1.22, -3], fov: 52, w: 5.3 },
  bench: { pos: [0.32, 2.02, -0.12], at: [0.32, 0.86, -1.62], fov: 54, w: 2.35 },
  wall: { pos: [0.1, 1.95, -0.3], at: [0.1, 1.95, -3], fov: 50, w: 2.5 },
  board: { pos: [0.9, 1.62, -0.55], at: [3.1, 1.62, -0.55], fov: 46, w: 2.72 },
  shelf: { pos: [-1.1, 1.44, -2.1], at: [-3.1, 1.4, -2.1], fov: 63, w: 1.7 },
  plan: { pos: [BX - 0.26, BTOP + 1.42, BZ + 0.265], at: [BX - 0.26, BTOP, BZ + 0.03], fov: 37, w: 1.84 }, // almost straight down: The diagram app fills the screen and still lies on the bench
  flip: { pos: [BX - 0.02, Y + 0.5, BZ + 1.36], at: [BX - 0.02, Y + 0.2, BZ + 0.1], fov: 40, w: 1.05 },
  ledger: { pos: [BX - 0.02, Y + 0.98, BZ + 0.44], at: [BX - 0.02, Y + 0.01, BZ + 0.112], fov: 33, w: 0.78 },
  flipshelf: { pos: [SX + 1.36, 1.86, SZ + 0.02], at: [SX + 0.06, 1.58, SZ + 0.02], fov: 40, w: 1.05 },
  today: { pos: [BX + 0.84 - 0.29, Y + 0.45, BZ - 0.2 + 0.84], at: [BX + 0.84 + 0.01, Y + 0.115, BZ - 0.2], fov: 34, w: 0.7 },
  clock: { pos: [BX - 0.98 + 0.085, Y + 0.33, BZ + 0.62], at: [BX - 0.98, Y + 0.2, BZ - 0.325], fov: 34, w: 0.5 },
  card: { pos: [BX + 0.0, 1.64, -0.46], at: [BX - 0.03, 1.0, -1.72], fov: 48, w: 1.5 },
  mat: { pos: [BX - 0.02, 2.14, -0.5], at: [BX - 0.02, 0.9, -1.535], fov: 42, w: 1.86 },
  letter: { pos: [BX - 0.71, 1.52, -0.7], at: [BX - 0.75, 1.085, BZ - 0.02], fov: 40, w: 0.56 },
  radio: { pos: [BX + 0.2, 1.24, -0.9], at: [BX + 0.225, 1.055, BZ - 0.31], fov: 36, w: 0.58 },
  parcel: { pos: [BX - 1.36, 1.22, BZ + 1.36], at: [BX - 1.6, 0.76, BZ + 0.42], fov: 36, w: 0.6 },
  tag: { pos: [1.13, 1.84, -2.12], at: [1.13, 1.84, -3], fov: 34, w: 0.42 },
  lava: { pos: [-1.98, 1.42, -0.86], at: [SX, 1.29, SZ + 0.6], fov: 34, w: 0.42 },
  kick: { pos: [0.1, 1.35, 3.5], at: [0.1, 1.3, -3], fov: 50, w: 3.4 },
};
const ZONES = ['shelf', 'wall', 'bench', 'board']; const PARENT = { library: 'shelf', ledger: 'bench', plan: 'bench', clock: 'bench', today: 'bench', flip: 'bench', card: 'bench', mat: 'bench', letter: 'bench', radio: 'bench', parcel: 'bench', tag: 'wall', lava: 'shelf', kick: 'shelf' }; const PASSING = ['den', 'library', 'ledger', 'flip', 'plan', 'kick', 'place', 'card', 'mat', 'letter', 'radio', 'parcel', 'tag']; // places Muri doesn't open on next time
function solve(name) {
  if (name === 'flip' && flip.state.home === 'shelf') name = 'flipshelf'; const a = innerWidth / innerHeight, v = name === 'bench' && a < 0.8 ? { ...V.bench, pos: [BX - 0.03, 2.02, -0.12], at: [BX - 0.03, 0.86, -1.62], w: 2.5 } : V[name]; const pos = new THREE.Vector3(...v.pos), at = new THREE.Vector3(...v.at); const dir = pos.clone().sub(at); let dist = dir.length(); dir.normalize(); const need = (d) => (2 * Math.atan(v.w / 2 / d / a) * 180) / Math.PI; let fov = Math.max(v.fov, need(dist)); const cap = Math.max(v.fov, 64);
  if (fov > cap) { dist = v.w / 2 / a / Math.tan((cap * Math.PI) / 360); pos.copy(at).addScaledVector(dir, dist); pos.set(Math.max(-2.9, Math.min(2.9, pos.x)), Math.min(2.6, pos.y), Math.min(5.4, pos.z)); fov = Math.min(88, Math.max(cap, need(pos.distanceTo(at)))); } return { pos, at, fov };
}
const houseRect = () => (narrow() ? { x: 0, y: 56, w: innerWidth, h: innerHeight - 56 - 78 } : { x: 0, y: 42, w: innerWidth, h: innerHeight - 42 - 56 });
const placeRect = () => (narrow() ? { x: 0, y: 54, w: innerWidth, h: sheetOpen() ? innerHeight * 0.36 : innerHeight - 140 } : { x: 0, y: 50, w: innerWidth - (sheetOpen() ? 440 : 0), h: innerHeight - 120 });
function goal(name) { if (name === 'library') return library.goal(); if (name === 'den' || name.startsWith('den/')) return den.goal(name.split('/')[1]); if (name === 'house') return vec(house.frame(null, houseRect())); if (name === 'place') return vec(house.frame(placeId, placeRect())); return solve(name); }
const vec = (f) => ({ pos: new THREE.Vector3(...f.pos), at: new THREE.Vector3(...f.at), fov: f.fov });

const known = (n) => n === 'house' || n === 'library' || n === 'den' || !!V[n]; let placeId = null; const hashName = location.hash.slice(1);
let view = known(hashName) && !PASSING.includes(hashName) ? hashName : V[lsGet('view', '')] ? lsGet('view') : 'room';
const cur = { pos: new THREE.Vector3(), at: new THREE.Vector3(), fov: 50 };
let tween = null, started = false, glide = null; const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (1 - (1 + 8.4 * t) * Math.exp(-8.4 * t)) / 0.99789; // a spring without a bounce: it answers at once and lands softly
function snap(g) { glide?.cancel(); cur.pos.copy(g.pos); cur.at.copy(g.at); cur.fov = g.fov; tween = null; kick(); }
function fly(g, dur, done) { tween = { t0: performance.now(), dur: reduced() ? 1 : dur, fromP: cur.pos.clone(), fromA: cur.at.clone(), fromF: cur.fov, toP: g.pos, toA: g.at, toF: g.fov, done }; kick(); }
const fadeEl = $('#fade'); let fadeT = 0;
function crossfade(swap) { // freeze the last frame over the page, change scenes underneath, let it dissolve
  if (reduced() || SHOT) { swap(); return; } renderNow(); const s = Math.min(1, 1400 / innerWidth); fadeEl.width = innerWidth * s; fadeEl.height = innerHeight * s; fadeEl.getContext('2d').drawImage(canvas, 0, 0, fadeEl.width, fadeEl.height); fadeEl.className = 'on'; swap(); clearTimeout(fadeT); requestAnimationFrame(() => requestAnimationFrame(() => { fadeEl.className = 'out'; fadeT = setTimeout(() => { fadeEl.className = ''; }, 560); }));
}
function goTo(name, o = {}) {
  if (name === 'inbox') return goInbox(); if (!known(name) && name !== 'place') return; if (name === view && name !== 'place' && !o.force && started) return;
  const from = view, toHouse = name === 'house' || name === 'place'; if (name !== 'room') closePickup(); if (from === 'wall' && name !== 'wall') wall.leave(); if (from === 'flip' && name !== 'flip') flip.close(); if (from === 'ledger' && name !== 'ledger') ledger.close(); if (name === 'ledger') { if (mats.state.id) rollUp(); ledger.open(); }
  if (from === 'kick' && name !== 'kick') game.stop(); if (from === 'plan' && name !== 'plan' && plan.state.open) plan.close(true); if (from === 'letter' && name !== 'letter') letters.close(); if (!toHouse && sheetOpen() && name !== 'shelf') closeSheet(true); if (name === 'house' && sheetOpen()) closeSheet(true);
  if (toHouse) buildHouse(); view = name; if (!toHouse) house.liftTo('studio'); if (!PASSING.includes(name)) lsSet('view', name); hoverZone = null; tip.style.opacity = 0; hush();
  try { history.replaceState(null, '', '#' + (name === 'place' ? 'house' : name)); } catch (e) { /* sandboxed */ }
  updateHud(); const quick = o.jump; if (name !== 'den') pet.follow(toHouse || name === 'library' ? '' : name, toHouse || name === 'library' ? '' : comes(name));
  if (name === 'den') { if (sc === 'house') setScene('room'); const w = pet.lend(); if (!w) return; const land = () => { den.enter(w, o.spot); setScene('den'); const g = den.goal(); snap({ pos: g.pos.clone().add(new THREE.Vector3(0, 0.05, 0.9)), at: g.at, fov: g.fov }); fly(g, 900); }; return quick ? (den.enter(w, o.spot), setScene('den'), snap(goal(name))) : crossfade(land); }
  if (from === 'den' && sc === 'den') { den.leave(); const back = () => { pet.back(); setScene('room'); snap(goal(toHouse || name === 'library' ? 'room' : name)); if (toHouse || name === 'library') goTo(name, { force: true }); }; return quick ? back() : crossfade(back); }
  if (name === 'library') { if (sc === 'house') { setScene('room'); snap(goal('shelf')); } renderNow(); library.enter(canvas, o.book); const land = () => { setScene('library'); const g = library.goal(); snap({ pos: g.pos.clone().add(new THREE.Vector3(0, 0.03, 0.2)), at: g.at, fov: g.fov }); fly(g, 800); }; return quick ? (setScene('library'), snap(goal(name))) : crossfade(land); }
  if (from === 'library' && sc === 'library') { library.leave(); const back = () => { setScene('room'); snap(goal(toHouse ? 'room' : name)); if (toHouse) goTo(name, { force: true }); }; return quick ? back() : crossfade(back); }
  if (toHouse && sc !== 'house') { const land = () => { setScene('house'); snap(vec(house.frame('_studio', fullRect()))); fly(goal(name), name === 'place' ? 1200 : 1350); }; if (quick) { setScene('house'); return snap(goal(name)); } return crossfade(land); }
  if (!toHouse && sc === 'house') { const enter = () => crossfade(() => { setScene('room'); const g = goal(view === 'house' || view === 'place' ? 'room' : view); const r = solve('room'); snap({ pos: r.pos.clone().add(new THREE.Vector3(0, 0.04, 0.95)), at: r.at.clone(), fov: r.fov }); fly(g, 1250); }); if (quick) { setScene('room'); return snap(goal(name)); } return fly(vec(house.frame('_studio', fullRect())), 760, enter); }
  if (o.glide) return; glide.cancel(); if (quick) return snap(goal(name)); fly(goal(name), toHouse ? 950 : PARENT[name] === from || PARENT[from] === name ? 820 : 1000);
}
const fullRect = () => ({ x: 0, y: 0, w: innerWidth, h: innerHeight });
window.goTo = goTo;
function visit(id, o = {}) { // open a project: in the studio its box slides off the shelf; in the House its room comes closer
  const r = P.room(id); if (!r) return; if (r.special) return goTo(r.special);
  if (sc === 'house') { placeId = house.cell(id) ? id : null; house.liftTo(r.floor); house.focus(id); openRoom(id, o); return goTo(placeId ? 'place' : 'house', { force: true }); }
  if (view === 'mat' && mats.state.id === id) return openRoom(id, o); if (view !== 'shelf') goTo('shelf'); openRoom(id, o); const b = projObjs.find((q) => q.userData.project === id || q.userData.project === r.in); if (b) setTimeout(() => slideOut(b), tween ? 900 : 0);
}

/* ---------------- hover name + brackets (nothing floats over the room at rest) ---------------- */
const labelsEl = $('#labels'); const hoverEl = $('#hover');
const ZONE_NAME = { bench: 'WORKBENCH', wall: 'ASPIRATIONS', board: 'WHITEBOARD', shelf: 'WORKS & HOBBIES' };
const brackets = {};
for (const z of ZONES) { const el = document.createElement('div'); el.className = 'brk'; el.innerHTML = '<i></i><i></i><i></i><i></i>'; labelsEl.appendChild(el); brackets[z] = el; }
const zoneBoxes = {};
function computeZoneBoxes() { for (const z in zones) zoneBoxes[z] = new THREE.Box3().setFromObject(zones[z]); }
const tmp = new THREE.Vector3(); const corner = new THREE.Vector3();
function project(v) { tmp.copy(v).project(cam()); return { x: (tmp.x * 0.5 + 0.5) * innerWidth, y: (-tmp.y * 0.5 + 0.5) * innerHeight, vis: tmp.z < 1 }; }
let hoverZone = null;
function placeOverlay(settled) {
  const show = settled && view === 'room' && custom.labels !== false && !PHONE;
  for (const z in brackets) {
    const el = brackets[z]; const on = show && z === hoverZone; el.classList.toggle('hot', on);
    if (!on) continue;
    const b = zoneBoxes[z]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) { const p = project(corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    x0 = Math.max(8, x0 - 14); y0 = Math.max(46, y0 - 14); x1 = Math.min(innerWidth - 8, x1 + 14); y1 = Math.min(innerHeight - 8, y1 + 14);
    Object.assign(el.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
    hoverEl.textContent = ZONE_NAME[z]; hoverEl.style.transform = `translate(${(x0 + x1) / 2}px, ${y0 - 4}px) translate(-50%, -100%)`;
  }
  hoverEl.style.opacity = show && hoverZone ? 1 : 0;
  placeBoard(settled); plan.place(); placeSay();
}

/* ---------------- whiteboard: your board, or a deck played on it ---------------- */
const slide = { t: null, url: lsGet('deckSnap', ''), pos: lsGet('deckPos', null) }; const deckFrame = $('#deckframe'); let deckLoaded = false, deckMode = lsGet('deckMode', false); const wbCorner = new THREE.Vector3();
let deckBig = false, deckN = 0; function bigDeck(on = !deckBig) { deckBig = on; document.body.classList.toggle('deckbig', on); kick(); }
// over the board a resting finger moves nothing: only a real swipe leaves it, so what you tap or draw isn't taken away
const hold = { x: 0, y: 0, at: 0, go: false }; function offBoard(dx, dy, pinch) { const now = performance.now(); if (now - hold.at > 240) { hold.x = hold.y = 0; hold.go = false; } hold.at = now; if (deckBig && view === 'board' && deckMode) return; if (!hold.go) { hold.x += dx; hold.y += dy; if (Math.hypot(hold.x, hold.y) < (pinch ? 6 : 70)) return; hold.go = true; } gesture(dx, dy, pinch); }
function boardRect() { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { wbCorner.set(x * 1.3, y * 0.75, 0.013); wb.localToWorld(wbCorner); const p = project(wbCorner); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }
function placeBoard(settled) {
  const on = settled && view === 'board'; const deck = on && deckMode; deckFrame.classList.toggle('here', view === 'board' && deckMode && deckLoaded); deckFrame.classList.toggle('on', deck); deckBar(deck); if (deckBig && (view !== 'board' || !deckMode)) bigDeck(false); wboard.place(on && !deck ? boardRect() : null, on && !deck); document.body.classList.toggle('ondeck', deck);
  if (!deck) return; if (!deckLoaded) { deckLoaded = true; loadDeck(deckFrame); } if (deckBig) return Object.assign(deckFrame.style, { left: 0, top: 0, width: '100vw', height: 'calc(100dvh - 56px)' }); const r = boardRect(); if (narrow()) { const h = innerWidth * 0.66; Object.assign(deckFrame.style, { left: 0, top: (innerHeight - h) / 2 - 20 + 'px', width: innerWidth + 'px', height: h + 'px' }); } else Object.assign(deckFrame.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
}
// the slide you left on the board stays on the board: the deck sends a picture of itself each time it settles
function showOnBoard() { const want = deckMode && slide.t ? slide.t : wboard.texture; if (wbSurface.material.map === want) return; const first = !wbSurface.material.map; wbSurface.material.map = want; if (first) wbSurface.material.needsUpdate = true; kick(); }
function takeSlide(url, pos) { slide.url = url; if (pos) { slide.pos = pos; lsSet('deckPos', pos); } if (!lsSet('deckSnap', url)) lsSet('deckSnap', ''); const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const cx = c.getContext('2d'); if (isDark()) cx.filter = 'invert(.9) hue-rotate(180deg)'; cx.drawImage(i, 0, 0); if (slide.t) slide.t.dispose(); slide.t = new THREE.CanvasTexture(c); slide.t.colorSpace = THREE.SRGBColorSpace; slide.t.anisotropy = aniso; showOnBoard(); }; i.src = url; }
function deckSlide() { if (slide.url) takeSlide(slide.url); }
function setDeck(on, id) { if (id && id !== lsGet('deck', 'live')) { slide.pos = null; lsSet('deckPos', null); } deckMode = on; showOnBoard(); lsSet('deckMode', on); if (on && id) { deckLoaded = true; loadDeck(deckFrame, id); } if (view !== 'board') goTo('board'); kick(); }

/* ---------------- animations: mode switch ---------------- */
const anims = [];
function animate(dur, fn, delay = 0, done = null) { anims.push({ t0: performance.now() + delay, dur, fn, done }); kick(); }
function runAnims(now) {
  for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; const k = (now - a.t0) / a.dur; if (k < 0) continue; a.fn(Math.min(1, k)); if (k >= 1) { anims.splice(i, 1); a.done && a.done(); } }
}
const backOut = (k) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
let switching = false;
function switchMode(m) { setTimeout(() => pet.check(), 0);
  if (level() < 3 || m === mode || switching || !MODES.includes(m) || plan.state.open) return; if (mats.state.id) rollUp();
  const from = keyObjs[MODES.indexOf(mode)].position.clone(); mode = m; lsSet('mode', m); paintKeys(); updateHud();
  const to = keyObjs[MODES.indexOf(m)].position.clone();
  if (reduced() || sc === 'house' || Object.values(clears).some(Boolean)) { paintBlocks(); updateClock(); updateTray(); return; }
  switching = true;
  blockObjs.forEach((g, i) => {
    const p0 = slotPos[i].clone(), p1 = new THREE.Vector3(from.x, Y + 0.01, from.z), r0 = (i - 1) * 0.04;
    animate(430, (k) => { const e = k * k * (3 - 2 * k); g.position.lerpVectors(p0, p1, e); g.position.y += Math.sin(e * Math.PI) * 0.07; g.scale.setScalar(1 - 0.9 * e); g.rotation.y = r0 + e * 0.7; }, i * 70,
      i === 2 ? () => deliver(to) : null);
  });
}
function deliver(to) {
  paintBlocks();
  blockObjs.forEach((g, i) => {
    const p0 = new THREE.Vector3(to.x, Y, to.z), p1 = slotPos[i].clone(), r0 = (i - 1) * 0.04;
    animate(680, (k) => { const e = backOut(k); g.position.lerpVectors(p0, p1, Math.min(1, k * 1.08)); g.position.y = Y + Math.sin(Math.min(1, k) * Math.PI) * 0.16; g.scale.setScalar(0.1 + 0.9 * Math.min(1.12, e)); g.rotation.y = r0 - (1 - k) * 0.7; }, 60 + i * 100,
      i === 2 ? () => { blockObjs.forEach((b, j) => { b.position.copy(slotPos[j]); b.scale.setScalar(1); b.rotation.y = (j - 1) * 0.04; }); switching = false; updateClock(); updateTray(); } : null);
  });
}
// the bench clears itself for a blueprint, a mat, or one card: things shrink into the wood one after another, and come back after
const bigBox = [wins.root], paperwork = [...blockObjs, ...keyObjs, ledger.root, cup, mug, stand]; const CLEARS = { ledger: [tray, ...paperwork.filter((o) => o !== ledger.root)], mat: [tray, ...paperwork], focus: paperwork, card: paperwork, plan: [...bigBox, pet.group, clock.group, tray, ...paperwork.slice(0, -1), radio.group, focus.lamp, mats.group] }; CLEARS.start = [...bigBox, pet.group, tray, ...paperwork, radio.group, mats.cabinet, ...mats.fronts, crate]; const clears = {}, gone = new Set(), full = new Map(), own = new Map(); const clutter = [...new Set(Object.values(CLEARS).flat())];
function clear(why, on) {
  clears[why] = on; if (why === 'plan' && started) setTimeout(() => closing.check(), 40); const want = new Set(Object.keys(clears).filter((k) => clears[k]).flatMap((k) => CLEARS[k])); let i = 0; clutter.forEach((o) => {
    const off = want.has(o); if (off === gone.has(o)) return; if (!full.has(o)) full.set(o, o.scale.x); if (off) { gone.add(o); if (!own.has(o)) own.set(o, o.visible); } else gone.delete(o); const mine = own.get(o); /* one that was already hidden (a rolled-up mat) stays hidden on the way back */ const s = full.get(o); animate(reduced() ? 1 : off ? 240 : 420, (k) => { const e = off ? 1 - k * k : backOut(k); o.scale.setScalar(Math.max(0.0001, e * s)); if (mine) o.visible = e > 0.01; }, reduced() ? 0 : i++ * 22 + (off ? 0 : 60), () => { const h = gone.has(o); o.scale.setScalar(h ? 0.0001 : s); if (mine) o.visible = !h; if (!h) own.delete(o); });
  });
}
const clearBench = (on) => clear('plan', on);

/* ---------------- blueprint on the bench, football, board ---------------- */
const plan = createPlan({ group: bench, at: { x: BX - 1.09, y: Y + 0.0015, z: BZ + 0.02 }, mats: M, animate, project, kick, shadows: () => shadowsDirty(), hooks: { clear: clearBench, toast: (a, b) => toast(a, b), details: (b) => openBlueprint(b), opened: () => { if (view !== 'plan') goTo('plan'); }, closed: () => { if (view === 'plan') goTo('bench'); }, turned: () => rollOf(), changed: () => { updateRack(); rollOf(); if (sheetOpen()) refreshSheet(); } } });
addEventListener('muri-flow', () => unrollPlan('all'));
function rollOf() { const id = plan.state.open && !plan.state.home ? plan.state.bp?.id : ''; rollObjs.forEach((r) => { r.visible = r.userData.blueprint.id !== id; }); plan.rolled(rollObjs.find((r) => r.userData.blueprint.id === id) || null); kick(); }
function unrollPlan(id) { const home = id === 'all' || !id, bp = home ? { id: '', title: 'Diagrams', mermaid: '' } : bpById(id); if (!bp) return toast('That blueprint isn’t in the crate'); if (sheetOpen()) closeSheet(true); const start = () => plan.open(bp, rollObjs.find((r) => r.userData.blueprint.id === bp.id), home); if (plan.state.open) return start(); if (view === 'bench' && !tween) return start(); goTo('bench'); const wait = setInterval(() => { if (view !== 'bench') return clearInterval(wait); if (!tween && sc === 'room') { clearInterval(wait); start(); } }, 60); }
const scoreEl = $('#score'); const game = keepUps(ball, BALL, { kick: () => shadowsDirty(), onScore: (s) => { scoreEl.classList.toggle('on', s.on); scoreEl.innerHTML = `<b>${s.n}</b><span>${s.over ? 'Down! Tap the ball to go again. Best ' + s.best : s.n ? 'Best ' + s.best : 'Tap the ball to keep it up'}</span>`; } });
const wboard = createBoard({ narrow, hooks: { kick, toast: (a, b) => toast(a, b), gesture: (x, y, p) => offBoard(x, y, p), decks: () => setDeck(true), leave: () => goTo('room') } });
if (deckMode && slide.url) takeSlide(slide.url); showOnBoard();

/* ---------------- timer bar and the countdown in the top bar ---------------- */
const tbar = $('#tbar'); let tbarWas = '';
function renderTimer() {
  const on = clock.running(), L = clock.left(); const chip = $('#tleft'); chip.classList.toggle('on', on); if (on) chip.textContent = mmss(L); tbar.classList.toggle('on', view === 'clock'); if (view !== 'clock') { tbarWas = ''; return; }
  const key = clock.dragging() ? 'd' + Math.round(L / 60) : on ? 'r' : 's'; if (key !== tbarWas) { tbarWas = key; tbar.innerHTML = clock.dragging() ? `<b>${Math.round(L / 60)} minutes</b>` : on ? '<b id="tnow"></b><button class="pb" data-m="+5">5 more</button><button class="pb pri" data-m="stop">Stop</button>' : '<b class="say">Turn the dial, or</b>' + [5, 10, 25, 50].map((m) => `<button class="pb" data-m="${m}">${m} min</button>`).join('') + '<button class="pb" data-m="color">Colour</button>'; }
  const n = $('#tnow'); if (n) n.textContent = mmss(L) + ' left';
}
tbar.addEventListener('click', (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; if (m === 'stop') return clock.stop(); if (m === 'color') { const k = Object.keys(CLOCK_COLORS); return clock.color(k[(k.indexOf(clock.color()) + 1) % k.length]); } if (m === '+5') clock.more(5); else clock.set(Number(m)); }); $('#tleft').addEventListener('click', () => goTo('clock'));
function clockTick() { if (document.hidden && !clock.running()) return; clock.tick(!resting && ['clock', 'bench'].includes(view) && !document.hidden && !power.battery || view === 'clock'); renderTimer(); }
setInterval(clockTick, 1000);
const dialPlane = new THREE.Plane(), dialPt = new THREE.Vector3(), dialN = new THREE.Vector3(); function dial(e) { clock.face.getWorldDirection(dialN); clock.face.getWorldPosition(dialPt); dialPlane.setFromNormalAndCoplanarPoint(dialN, dialPt); return aim(e.clientX, e.clientY).ray.intersectPlane(dialPlane, dialPt); }
let dialing = false; canvas.addEventListener('pointerdown', (e) => { if (view !== 'clock' || tween || !pick(e.clientX, e.clientY, [clock.group])) return; dialing = true; canvas.setPointerCapture(e.pointerId); const p = dial(e); if (p) clock.drag(p); renderTimer(); });
canvas.addEventListener('pointermove', (e) => { if (!dialing) return; const p = dial(e); if (p) clock.drag(p); renderTimer(); }); const dialEnd = () => { if (!dialing) return; dialing = false; const m = clock.drop(); if (m) toast(m + '-minute timer'); renderTimer(); }; canvas.addEventListener('pointerup', dialEnd); canvas.addEventListener('pointercancel', dialEnd);

/* ---------------- music bar ---------------- */
const mbar = $('#mbar');
function renderMusic() { const m = MU.music; mbar.classList.toggle('on', view === 'lava'); $('#nowplay').classList.toggle('on', m.on && view !== 'lava'); $('#nowplay').textContent = m.on ? '♪ ' + m.name : ''; if (view !== 'lava') return; mbar.innerHTML = `<button class="pb pri" data-a="play">${m.on ? 'Pause' : 'Play'}</button><b>${m.err ? m.err : m.on || m.name ? escH(m.name) : 'House beat'}</b><button class="pb ${m.kind === 'beat' && m.on ? 'on' : ''}" data-a="beat">House beat</button><label class="pb">Your song<input type="file" accept="audio/*" hidden></label>${MU.canPc ? '<button class="pb" data-a="pc">This PC’s sound</button>' : ''}${MU.canMic ? '<button class="pb" data-a="mic">Microphone</button>' : ''}<button class="pb" data-a="look">Colours</button>`; }
const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
mbar.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'play') MU.toggle(); if (a === 'beat') MU.beat(); if (a === 'pc') MU.pc(); if (a === 'mic') MU.mic(); if (a === 'look') { lava.next(); kick(); } });
mbar.addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) MU.file(f); }); $('#nowplay').addEventListener('click', () => goTo('lava')); MU.onMusic(() => { renderMusic(); tickLight(); });

/* ---------------- data ---------------- */
async function refresh(force) {
  if (force || store.live || !store.items.length || APP) await loadAll();
  paintBlocks(); updateTray(); updateRack(); updateClock(); updateHud();  renderer.shadowMap.needsUpdate = true; countMail();
  if (document.querySelector('#inbox.on')) renderInbox();
  kick();
}
let mailWas = -1; function countMail() { const n = store.items.filter((i) => i.kind !== 'read').length; document.querySelectorAll('.inboxCount').forEach((e) => { e.textContent = n || ''; e.style.display = n ? 'grid' : 'none'; }); const l = P.leftOff().length; document.querySelectorAll('.leftCount').forEach((e) => { e.textContent = l || ''; e.style.display = l ? 'grid' : 'none'; }); if (mailCount() !== mailWas) { mailWas = mailCount(); if (houseUp) house.rebuild('ops'); } }
const goInbox = () => { if (level() === 1) return toast('The inbox is put away', 'Settings, Look: choose a fair amount to bring it back.'); if (sc === 'house' || !store.items.length) return openInbox(); if (mats.state.id) rollUp(); letters.read(); };
function roomsChanged(floor, light) { briefNow(); updateClock(); if (floor && houseUp) house.rebuild(floor); mats.refresh(); mats.redo(); updateProjects(openId()); countMail(); wboard.refresh(); if (light) renderer.shadowMap.needsUpdate = true; kick(); }
// everything in one box, held up in front of the shelf
function lookThrough(id) { const l = P.inside(id); if (!l.length) return; closeSheet(true); const b = projObjs.find((q) => q.userData.project === id), at = b ? b.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0.1, 0.1, 0)) : new THREE.Vector3(SX, 1.7, SZ); flip.open(l.map((r) => ({ id: r.pic || r.id, t: r.name, n: r.next || P.STATES[r.state], to: 'room:' + r.id })), at, 'shelf', { x: SX + 0.42, y: 1.36, z: SZ + 0.02, ry: Math.PI / 2 }); goTo('flip', { force: true }); }
/* the left-off round: every room you left, one after another */
let round = null; function startRound() { const list = P.leftOff().map((r) => r.id); if (!list.length) return toast('Nothing left off', 'Everything is running or finished.'); round = { list, i: 0 }; visit(list[0], { tour: { i: 0, n: list.length } }); }
function tourNext() { if (!round) return closeSheet(); round.i++; while (round.i < round.list.length && !P.room(round.list[round.i])) round.i++; if (round.i >= round.list.length) { round = null; closeSheet(); return toast('That’s everything', 'You’ve looked at every project you left off.'); } visit(round.list[round.i], { tour: { i: round.i, n: round.list.length } }); }
const appHooks = {
  toast: (t, s) => toast(t, s), refresh: (f) => refresh(f), blocks: (m) => blocksFor(m), pickSlot: (it) => pickSlot(it),
  blockChanged: () => { paintBlocks(); updateClock(); shadowsDirty(); }, blocksChanged: () => { paintBlocks(); updateClock(); kick(); }, blueprintsChanged: () => { updateRack(); plan.repaint(); shadowsDirty(); },
  customChanged: () => { custom = getCustom(); applyMurals(); rug.visible = custom.rug !== false; if (houseUp) house.rebuild(); kick(); }, perfChanged: () => applyPerf(), lightChanged: () => tickLight(true), dayChanged: () => { closing.check(); syncFocus(); }, roomLook: () => (LINES ? 'lines' : 'real'), level, levelChanged: () => setLevel(), flowChanged: (look) => (look ? plan.look() : plan.reload()),
  paper: (h, ok, w) => paper(h, ok, w), adaptNow: () => adaptTick(true), suggest: (id, a) => suggest(id, a), briefNow: (n) => briefNow(n), drawers: () => mats.ids(), drawersChanged: () => { mats.refresh(); updateProjects(); updateClock(); shadowsDirty(); }, petChanged: (on, fly, size) => { if (size) pet.resize(size); if (on === undefined) return pet.reload(); if (fly !== undefined) pet.flies(fly); if (on !== pet.state.on) pet.show(on); }, modesChanged: () => modesChanged(), openSettings: (t) => openSettings(t), closePanels: () => closeAll(), go: (v) => goTo(v), visit: (id) => visit(id), round: startRound, newProject: () => newRoom(), unroll: (id) => unrollPlan(id), playDeck: (id) => setDeck(true, id), myBoard: () => setDeck(false), openBoard: (id) => wboard.open(id), stick: (t) => wboard.addNote(t), openThing: (id) => openThing(id),
  deckTurned: (at) => { slide.wait = true; slide.pos = at || null; lsSet('deckPos', slide.pos); }, deckAt: () => slide.pos, deckCount: () => deckN, deckFull: () => bigDeck(), workBrief: () => workBrief(), launch: (u) => launch(u),
  openBlockOf: (m, slot) => { if (m !== mode) switchMode(m); goTo('bench'); setTimeout(() => openBlock(blocksFor(m).find((b) => b.slot === slot), { x: innerWidth / 2, y: innerHeight / 2 }), sc === 'house' ? 2600 : 1400); },
  openBlueprint: (p) => unrollPlan(p.id), appCfg: () => appCfg, setAppCfg: async (patch) => { if (APP) appCfg = await APP.setConfig(patch); return appCfg; },
  refreshAppCfg: async () => { if (APP) { try { appCfg = await APP.getConfig(); } catch (e) { /* app busy */ } } return appCfg; },
};
// a suggestion answered: yes does it, no keeps it away for two months, not now for three days
function suggest(id, a) { const r = SUG.answer(id, a); if (!r) return; const again = () => { refresh(true); roomsChanged(P.room(r.s.room)?.floor, true); work.refresh(); if (sheetOpen()) refreshSheet(); }; again(); if (a === 'yes') { if (r.s.do?.act) act(r.s.do.act); toast(r.s.did || 'Done', r.s.do?.txt || '', r.undo ? { label: 'Undo', fn: () => { r.undo(); again(); toast('Undone'); } } : null); } else toast(a === 'no' ? 'Left as it is' : 'Asked again in three days'); }
async function adaptTick(first) { // every ten minutes, when you're here: did the folders move, is there a reason to write?
  if (level() < 2 || (document.hidden && !first)) return; const looked = await ADAPT.look(appCfg.briefDir); let n = 0; if (ADAPT.on('letters')) n = ADAPT.letters({ drawers: mats.ids(), today: DAY.today().items }); else SUG.withdraw((s) => s.from === 'tool'); if (ADAPT.on('sunday') && ADAPT.sunday()) n++; if (looked || n) { await refresh(true); if (looked) mats.redo(); } if (n && !first) toast(n === 1 ? 'A letter from Muri' : n + ' letters from Muri', 'In the inbox, when you have a minute.');
}
let briefT = 0; function briefNow(now) { if (!APP?.brief || !appCfg.briefDir) return; clearTimeout(briefT); briefT = setTimeout(async () => { const r = await APP.brief(workBrief()).catch(() => null); if (r && !r.ok && now) toast('The brief wasn’t written', r.error); else if (now) toast('Your brief is written', 'WORK.md'); }, now ? 50 : 4000); }
function saveThought(text) { // say it once: it finds the project, the day and what you mean
  const h = SAY.hear(text), f = SAY.file(h, mode); if (!f) return; const again = () => { refresh(true); roomsChanged(h.room?.floor, h.kind === 'state'); if (sheetOpen()) refreshSheet(); work.refresh(); }; again(); toast(SAY.tell(h), h.text.slice(0, 60), { label: 'Undo', fn: () => { f.undo(); again(); toast('Undone'); } }); return h;
}
const work = createWork({ toast: (t, s, x) => toast(t, s, x), changed: (fl, light) => roomsChanged(fl, light), say: (t) => saveThought(t), visit: (id) => visit(id), mat: (id) => rollOut(id), newProject: () => newRoom() });
function act(a) {
  const [k, x, y] = a; if (k === 'thought') return saveThought(x); if (k === 'left') return leftOff(); closePickup();
  ({ memory: () => memory.open(), scan: () => memory.scan(), runmode: () => memory.go(x), remake: () => { setDeck(true, x); remakePanel(deckFrame, String(y || ''), String(x || ''), !!a[3]); }, dark: () => setTheme(isDark() ? 'light' : 'dark'), film: () => makeFilm(x), pet: () => (pet.here() || view === 'den' ? denGo(x || 'home') : openSettings('look')), work: () => work.open(x), apps: () => apps.open(), book: () => openBookById(x), week: () => { ADAPT.sunday(new Date(), true); refresh(true).then(() => goTo('inbox')); }, 'today-add': () => { const r = P.room(x); if (r?.next) DAY.add(r.next, r.id); updateClock(); },
    'new-from': () => { const id = P.newId('r'), name = String(x).split(/[\\/]/).filter(Boolean).pop(); lsSet('newDirs', lsGet('newDirs', []).filter((f) => f !== x)); P.saveRoom({ id, floor: 'build', name: name.slice(0, 40), state: 'on', next: '', left: '', trail: [], links: [], bp: '', dir: x, kit: ['folder'], order: Date.now() }); roomsChanged('build', true); toast(name, 'It’s on the shelf', { label: 'Open it', fn: () => visit(id) }); }, go: () => goTo(x), visit: () => visit(x), thing: () => { if (view !== 'shelf') goTo('shelf'); openThing(x); }, board: () => { appHooks.myBoard(); wboard.open(x); }, round: startRound, new: () => newRoom(), mode: () => switchMode(x), focus: () => clock.set(50, 'Focus'), timer: () => { if (x) { clock.set(x); toast(x + '-minute timer', 'It’s on the bench clock.'); } else clock.stop(); }, block: () => appHooks.openBlockOf(x, y), plan: () => unrollPlan(x), settings: () => openSettings(x), mat: () => rollOut(x), rollup: rollUp, 'close-day': () => { if (mats.state.id) rollUp(); if (clock.running()) clock.stop(); if (view === 'letter') goTo('bench'); setTimeout(() => closing.closeDay(), mats.state.id ? 1500 : 60); }, level: () => { if (x) { lsSet('level', Number(x)); setLevel(); if (view !== 'bench') goTo('bench'); return toast(LEVELS[x][0], LEVELS[x][1]); } if (mats.state.id) rollUp(); if (clock.running()) clock.stop(); setTimeout(() => { start.open(false); }, 60); }, tour: () => start.tour(level()), again: () => { try { sessionStorage.setItem('muri.quiet', '1'); } catch (e) { /* private window */ } location.reload(); }, today: () => { goTo('today'); setTimeout(writeToday, 900); }, box: () => { if (x) switchMode(x); goTo('bench'); setTimeout(() => editBox(x || mode), 900); }, checkup: async () => { goTo('tag'); if (APP?.checkup) await APP.checkup(true); }, look: () => setLook(x), updates: async () => { if (!APP?.updates) return; toast('Looking for a new version…'); const u = await APP.updates(true); if (!u.next) toast('You have the newest Muri', short(u.now)); } })[k]?.();
}
/* ---------- today's three, and what each of the four boxes holds ---------- */
function paper(html, ok, wide) { const el = $('#writer'); el.innerHTML = `<form class="${wide ? 'wide' : ''}">${html}</form>`; el.classList.add('on'); setTimeout(() => { const f = el.querySelector('input'); f?.focus(); f?.select(); }, 30); const shut = () => { el.classList.remove('on'); el.onclick = el.onkeydown = null; }; el.onclick = (e) => { if (e.target === el || e.target.closest('[data-w=no]')) shut(); }; el.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') shut(); if (e.key === 'Enter' && e.target.matches('input')) { const l = [...el.querySelectorAll('input')], n = l[l.indexOf(e.target) + 1]; if (n) { e.preventDefault(); n.focus(); } } }; el.querySelector('form').onsubmit = (e) => { e.preventDefault(); shut(); ok(el); }; }
function writeToday() { if (level() === 1) return oneThing(); const l = DAY.today().items; paper(`<header><b>Three things for today</b><button type="button" class="sx" data-w="no" aria-label="Close">×</button></header><p class="wp">What isn’t ticked comes along to tomorrow.</p>${[0, 1, 2].map((i) => `<label>${['First', 'Then', 'And'][i]}<input id="d-${i}" maxlength="90" autocomplete="off" value="${escH(l[i]?.t || '')}"></label>`).join('')}<footer><button class="btn pri">Put it on the stand</button></footer>`, (el) => { DAY.setToday([0, 1, 2].map((i) => el.querySelector('#d-' + i).value)); updateClock(); bar2(); }); }
function editBox(m) { const mine = lsGet('modes', {})[m] || {}, name = mine.label || MODE_INFO[m].label[0] + MODE_INFO[m].label.slice(1).toLowerCase(), bl = blocksFor(m), no = (b) => b.title === 'Empty slot' || b.state === 'done'; paper(`<header><b>What are you doing here?</b><button type="button" class="sx" data-w="no" aria-label="Close">×</button></header><div class="two"><label>This box is called<input id="x-name" maxlength="10" autocomplete="off" value="${escH(name)}"></label><label>In a few words<input id="x-sub" maxlength="20" autocomplete="off" value="${escH(MODE_INFO[m].sub)}"></label></div>${bl.map((b, i) => `<div class="two"><label>${['First thing', 'Second thing', 'Third thing'][i]}<input id="x-t${i}" maxlength="60" autocomplete="off" value="${escH(no(b) ? '' : b.title)}"></label><label>Next step<input id="x-n${i}" maxlength="120" autocomplete="off" value="${escH(no(b) ? '' : b.next_action)}"></label></div>`).join('')}<footer><button class="btn pri">Keep it</button></footer>`, async (el) => {
  const v = (id) => el.querySelector(id).value.trim(); saveMode(m, { label: v('#x-name'), sub: v('#x-sub') }); for (let i = 0; i < 3; i++) { const b = bl[i], t = v('#x-t' + i), n = v('#x-n' + i); if (!t && no(b)) continue; await saveBlock(t ? { ...b, title: t, next_action: n, ...(no(b) ? { org: '', state: 'running', progress: 0, detail: '', opens: [] } : {}) } : { ...b, org: '', title: 'Empty slot', next_action: 'Tap the lit key to write here', state: 'idle', progress: 0, detail: '', opens: [], blueprint: '' }).catch((e) => toast('Could not save', e.message)); } modesChanged(); toast('Kept', MODE_INFO[m].label); }, true); }
function modesChanged() { MODES.forEach((m) => { keyTex[m].forEach((k) => k.dispose()); keyTex[m] = [keyCanvas(m, false), keyCanvas(m, true)]; }); keyObjs.forEach((k, i) => { k.userData.action.title = MODE_INFO[MODES[i]].label + ' mode'; }); paintKeys(); paintBlocks(); updateHud(); kick(); }
// the library: turn to a book, open it, choose what stands on the board
async function bookAct(a) {
  if (a === 'prev') return library.step(-1); if (a === 'next') return library.step(1); if (a === 'cat') { const c = library.cats(); return library.setCat(c[(c.indexOf(library.state.cat) + 1) % c.length]); }
  if (a === 'dir') { const r = await APP.booksFolder(); if (r?.ok) { await library.reload(); toast(library.state.books.length + ' books', 'On the board.'); } return; }
  if (a === 'read') { const b = library.current(); if (!b) return; if (!b.here) return toast(b.t, APP ? 'The file isn’t in your books folder any more.' : 'This book is on your laptop. Open it in the Muri app there.'); library.openBook(() => { document.body.classList.add('reading'); reader.open(b); }); }
}
async function addBooks(files) { let id = ''; for (const f of files) try { id = await BOOKS.addFile(f); } catch (e) { toast('Not added', e.message); } if (id) { library.state.cat = 'All'; await library.reload(id); toast('On the board', files.length > 1 ? files.length + ' books' : files[0].name); } }
// the ledger's own paper: one thing you sell, or money that came in
function ledgerAct(a) {
  if (a === 'prev') return ledger.step(-1); if (a === 'next') return ledger.step(1); const l = LEDGER.read(), it = a === 'new' ? null : ledger.current(), top = (t) => `<header><b>${t}</b><button type="button" class="sx" data-w="no" aria-label="Close">×</button></header>`, F = (k, t, v, x = '') => `<label>${t}<input id="g-${k}" autocomplete="off" value="${escH(v || '')}" ${x}></label>`;
  if (a === 'name') return paper(top('The name on the cover') + F('n', 'Name', l.name, 'maxlength="24"') + F('m', 'Money sign', l.money, 'maxlength="4"') + '<footer><button class="btn pri">Keep</button></footer>', (el) => { lsSet('ledger', { ...LEDGER.read(), name: el.querySelector('#g-n').value.trim() || 'What we sell', money: el.querySelector('#g-m').value.trim() || '₹' }); ledger.paint(true); bar2(); });
  if (a === 'in' && it) return paper(top('Money in, ' + escH(it.n)) + F('a', 'How much', '', 'inputmode="decimal"') + F('d', 'When', new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), 'type="date"') + F('t', 'From', '', 'maxlength="60" placeholder="Optional"') + '<footer><button class="btn pri">Write it in</button></footer>', (el) => { const n = Number(el.querySelector('#g-a').value.replace(/[^\d.-]/g, '')); if (!n) return toast('Not written', 'Give an amount.'); LEDGER.money(it.id, n, el.querySelector('#g-d').value, el.querySelector('#g-t').value.trim()); ledger.paint(true); toast('Written in', l.money + n.toLocaleString() + ' for ' + it.n); });
  paper(top(it ? 'What you sell' : 'Something you sell') + `<div class="two">${F('n', 'It’s called', it?.n, 'maxlength="60"')}${F('p', 'Price', it?.p, 'maxlength="30" placeholder="2000, or 2000 a month"')}</div>${F('w', 'Who it’s for', it?.w, 'maxlength="140"')}${F('s', 'How I say it, in one line', it?.s, 'maxlength="200"')}${F('f', 'What to improve', it?.f, 'maxlength="160"')}<footer>${it ? '<button type="button" class="lnk danger" data-w="no" data-tear="1">Tear this page out</button>' : ''}<button class="btn pri">Write it down</button></footer>`, (el) => { const v = (k) => el.querySelector('#g-' + k).value.trim(); if (!v('n')) return toast('Not written', 'It needs a name.'); ledger.saved(LEDGER.save({ id: it?.id || P.newId('s'), n: v('n'), p: v('p'), w: v('w'), s: v('s'), f: v('f') })); }, true);
  const t = $('#writer [data-tear]'); if (t) t.addEventListener('click', () => { LEDGER.drop(it.id); ledger.saved(null); toast('Torn out', it.n); });
}
function oneThing() { const was = lsGet('oneThing', ''); const el = $('#writer'); el.innerHTML = `<form><header><b>What’s the one thing?</b><button type="button" class="sx" data-w="no" aria-label="Close">×</button></header><label>I want to finish<input id="s-0" autocomplete="off" maxlength="60" value="${escH(was)}"></label><footer>${was ? '<button type="button" class="lnk" data-w="done">It’s done</button>' : ''}<button class="btn pri">Put it on the bench</button></footer></form>`; el.classList.add('on'); setTimeout(() => $('#s-0').select(), 30); const shut = () => { el.classList.remove('on'); updateClock(); }; el.onclick = (e) => { const w = e.target.closest('[data-w]')?.dataset.w; if (w === 'done') { lsSet('oneThing', ''); toast('Done', was); } if (w || e.target === el) shut(); }; el.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') shut(); }; el.querySelector('form').onsubmit = (e) => { e.preventDefault(); lsSet('oneThing', $('#s-0').value.trim()); shut(); }; }
function setLook(v) { lsSet('room3d', v === 'lines' ? 'lines' : 'real'); try { sessionStorage.setItem('muri.quiet', '1'); } catch (e) { /* private window */ } if (v !== 'lines' && appCfg.softGL) return APP.softGL(false); location.reload(); }
function openBookById(id) { if (view === 'library') { const i = library.state.list.findIndex((b) => b.id === id); if (i >= 0) library.to(i); return; } goTo('library', { book: id }); }
function leftOff() { if (view !== 'room') goTo('room'); if (pickupOpen()) closePickup(); else openPickup(); }
initPickup({ toast: appHooks.toast, mat: (id) => rollOut(id), go: (v) => goTo(v), visit: (id) => visit(id), round: startRound, note: () => openPalette('note') });
initPanels({ ...appHooks, mode: () => mode });
initSettings({ ...appHooks, act, mode: (m) => { if (MODES.includes(m)) switchMode(m); }, desktopFiles: () => desktopFiles() });
initDesktop({ ...appHooks, mode: () => mode });
const apps = initApps({ toast: (a, b) => toast(a, b) });
const memory = initMemory({ btn: $('#mem'), toast: (a, b) => toast(a, b) });
initSheet({ toast: appHooks.toast, mat: (id) => { closeSheet(true); rollOut(id); }, go: (v) => { closeSheet(true); goTo(v); }, visit: (id) => visit(id), plan: unrollPlan, book: (id) => openBookById(id), film: (id) => makeFilm(id), deck: (id) => setDeck(true, id), board: (id) => { closeSheet(true); wboard.open(id); setDeck(false); }, newBoard: (id, name) => ensureBoard('room-' + id, name), stick: (t) => wboard.addNote(t), changed: roomsChanged, newProject: () => newRoom(), thoughts: () => refresh(true), moved: (id) => { placeId = id; const r = P.room(id); if (houseUp) house.liftTo(r.floor); if (view === 'place') { if (house.cell(id)) goTo('place', { force: true }); else goTo('house'); } }, tourNext, look: (id) => lookThrough(id), thingsChanged: () => updateCases(), thingShown: (id) => pullCase(id),
  toBench: async (b) => { await saveBlock(b); closeSheet(true); if (mode !== b.mode) switchMode(b.mode); paintBlocks(); updateClock(); goTo('bench'); toast('On the bench', b.title); }, closed: (c) => { pullCase(null); round = null; if (view === 'place') { if (c.type === 'room') goTo('house'); } } });
wirePanels(deckFrame);
let appCfg = {};
function pullCase(id) { caseObjs.forEach((o) => { const h = o.userData.home; const on = o.userData.thing === id; const x0 = o.position.x, x1 = h.x + (on ? 0.13 : 0), r0 = o.rotation.y, r1 = on ? 0.35 : 0; if (Math.abs(x0 - x1) > 0.001) animate(reduced() ? 1 : 380, (k) => { const e = backOut(k); o.position.x = x0 + (x1 - x0) * e; o.rotation.y = r0 + (r1 - r0) * e; }); }); }
const BACKTO = { den: 'Room', library: 'Shelf', ledger: 'Bench', house: 'Room', room: '', place: 'House', plan: 'Bench', clock: 'Bench', today: 'Bench', flip: 'Back', card: 'Bench', mat: 'Bench', letter: 'Bench', radio: 'Bench', parcel: 'Bench', tag: 'Wall', lava: 'Shelf', kick: 'Shelf' };
const denGo = (spot) => { if (!spot) return; if (view !== 'den') return goTo('den', { spot }); if (spot === den.state.spot) return; den.arrive(spot); fly(den.goal(), 780); };
function updateHud() {
  document.body.classList.toggle('atroom', view === 'room');
  const b = $('#back'), to = BACKTO[view] ?? 'Room'; b.style.display = to ? 'flex' : 'none'; b.querySelector('span').textContent = to; document.body.dataset.view = view; document.body.classList.toggle('narrow', narrow());
  $('#modechip').textContent = MODE_INFO[mode].label; $('#modechip').style.background = MODE_INFO[mode].color;
  if (view !== 'bench' && sc !== 'house') closeAll(); renderMusic(); renderTimer(); bar2(); if (started) clockTick(); scoreEl.classList.toggle('on', view === 'kick'); lamp.visible = view !== 'wall' && view !== 'kick';
  const near = PARENT[view] || (view === 'place' ? 'house' : view); document.querySelectorAll('#dock button').forEach((x) => x.classList.toggle('on', x.dataset.v === near || (x.dataset.v === 'room' && narrow() && near === 'wall') || (x.dataset.v === 'desktop' && desktopOpen())));
}
const goBack = () => (view === 'plan' ? plan.close() : view === 'flip' ? goTo(flip.state.home) : goTo({ House: 'house', Room: 'room', Bench: 'bench', Shelf: 'shelf', Wall: 'wall' }[BACKTO[view] ?? 'Room']));
/* one small bar for the place you're in: the mat, the radio, the parcel, the check-up */
let report = null, update = null; const dbar = $('#dbar'); const short = (v) => String(v || '').replace(/\.0$/, '');
function bar2() {
  const B = (a, l, p) => `<button class="pb${p ? ' pri' : ''}" data-a="${a}">${l}</button>`; let h = '';
  if (view === 'mat' && mats.state.id) h = `<b>${escH(P.room(mats.state.id)?.name || '')}</b>` + (homeOf(mats.state.id) ? B('upto', 'All of ' + escH(P.room(homeOf(mats.state.id)).name), 1) : '') + B('more', 'More') + B('roll', 'Roll it up');
  if (view === 'library') { const k = library.current(), c = library.cats(); h = (library.state.list.length > 1 ? B('k-prev', '‹') : '') + `<b>${escH(k ? k.t : 'No books yet')}${k?.page > 1 ? ` <small>${k.pages ? 'page ' + k.page + ' of ' + k.pages : 'started'}</small>` : ''}</b>` + (library.state.list.length > 1 ? B('k-next', '›') : '') + (k ? B('k-read', k.page > 1 ? 'Read on' : 'Read', 1) : '') + (c.length > 2 ? B('k-cat', escH(library.state.cat === 'All' ? 'All books' : library.state.cat)) : '') + (APP?.booksFolder ? B('k-dir', BOOKS.folder ? 'Folder' : 'Choose the folder', !k) : `<label class="pb">Add a book<input type="file" accept=".pdf,.epub" hidden></label>`); }
  if (view === 'ledger') { const it = ledger.current(), n = LEDGER.read().items.length; h = it ? (n > 1 ? B('l-prev', '‹') : '') + `<b>${escH(it.n)}</b>` + (n > 1 ? B('l-next', '›') : '') + B('l-edit', 'Write', 1) + B('l-in', 'Money in') + B('l-new', 'Add') : `<b>${escH(LEDGER.read().name)}</b>` + B('l-new', 'Write the first one', 1); }
  if (view === 'flip' && flip.state.on) h = B('f-prev', '‹') + `<b>${escH(flip.current()?.t || '')}</b>` + B('f-next', '›') + B('f-open', 'Open it', 1);
  if (view === 'wall') h = wall.bar(B); if (view === 'today') h = `<b>Today</b>` + B('t-write', todayList().length ? 'Change the list' : 'Write today', 1) + (DAY.first() ? B('t-focus', '50 minutes on the first') : '') + (level() > 1 ? B('t-work', 'All my work') : '');
  if (view === 'radio') { const s = radio.state; h = `<b>${escH(radio.say())}</b>` + (APP?.volume || !APP ? B('mute', s.m ? 'Unmute' : 'Mute') : '') + (APP?.panel ? B('wifi', 'Wi-Fi') + B('battery', 'Battery') : ''); }
  if (view === 'parcel' && update) h = update.next ? `<b>Muri ${short(update.next.version)}</b>` + B('install', 'Open it', 1) + B('later', 'Later') : update.old ? `<b>You’re on Muri ${short(update.now)}</b>` + B('goback', 'Go back to ' + short(update.old.version)) + B('keepnew', 'Throw the old one away') : '';
  if (view === 'tag' && report) { const bad = report.rows.filter((q) => q.ok === false); h = `<b>${bad.length ? escH(bad[0].t + (bad[0].s ? ': ' + bad[0].s : '')) : 'Everything works'}</b>` + B('again', 'Check again', 1); }
  if (view === 'card' && focus.state.on) h = B('stoptimer', 'Stop the timer');
  dbar.innerHTML = h; dbar.classList.toggle('on', !!h); document.body.classList.toggle('barred', !!h);
}
dbar.addEventListener('change', (e) => { if (view === 'library' && e.target.files?.length) addBooks([...e.target.files]); });
dbar.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]'), a = b?.dataset.a; if (!a) return; if (view === 'wall') return wall.act(a); if (a[0] === 'l' && a[1] === '-') return ledgerAct(a.slice(2)); if (a[0] === 'k' && a[1] === '-') return bookAct(a.slice(2)); if (a === 'f-prev') return flip.step(-1); if (a === 'f-next') return flip.step(1); if (a === 'f-open') return launch(flip.current().to); if (a === 'upto') return rollOut(homeOf(mats.state.id)); if (a === 't-write') return writeToday(); if (a === 't-work') return work.open(); if (a === 't-focus') { clock.set(50, DAY.first()?.t || 'Focus'); return; } if (a === 'more') return openRoom(mats.state.id); if (a === 'roll') return rollUp(); if (a === 'stoptimer') return clock.stop();
  if (a === 'mute') { const m = !radio.state.m; radio.set({ m }); if (APP?.mute) APP.mute(m); else MU.volume(m ? 0 : radio.state.v); return bar2(); } if (a === 'wifi' || a === 'battery') return APP.panel(a);
  if (a === 'again') { b.textContent = 'Checking…'; await APP.checkup(true); return; } if (a === 'later') { goTo('room'); return toast('Kept for later', 'The parcel stays on the stool.'); } if (a === 'keepnew') { update = await APP.keepNew(); return goTo('room'); }
  if (a === 'install' || a === 'goback') { if (b.dataset.sure !== '1' && a === 'goback') { b.dataset.sure = '1'; b.textContent = 'Tap again to go back'; return; } b.textContent = a === 'install' ? 'Opening…' : 'Going back…'; b.disabled = true; const x = a === 'install' ? await APP.install() : await APP.goBack(); if (!x.ok) { toast('Not changed', x.error); bar2(); } else toast('Muri starts again now', a === 'install' ? 'Your room and notes stay as they are.' : ''); }
});
$('#back').addEventListener('click', goBack);
document.querySelectorAll('#dock button').forEach((b) => b.addEventListener('click', () => { const v = b.dataset.v; if (v === 'desktop') return toggleDesktop(); if (v === 'apps') return apps.toggle(); if (v === 'left') return leftOff(); if (v === 'work') return work.open(); if (v === 'note') return openPalette('note'); if (v === 'house' && view === 'place') return closeSheet(); goTo(v); }));
$('#gear').addEventListener('click', () => openSettings());
const againLabel = () => { const n = update?.next?.version, b = $('#again'), t = n ? 'Restart and open Muri ' + short(n) : 'Restart Muri'; b.title = t; b.setAttribute('aria-label', t); b.querySelector('i').hidden = !n; };
$('#again').addEventListener('click', async (e) => { const b = e.currentTarget; if (b.classList.contains('go')) return; b.classList.add('go'); document.activeElement?.blur?.(); toast(update?.next ? 'Opening Muri ' + short(update.next.version) : 'Muri starts again now', 'Everything you wrote is kept.'); await new Promise((r) => setTimeout(r, 700)); if (!APP?.restart) return location.reload(); const r = await APP.restart().catch(() => null); if (!r?.ok) { b.classList.remove('go'); toast('Not restarted', r?.error || 'Try RESTART.bat in the Muri folder.'); } });
$('#search').addEventListener('click', () => openPalette());
addEventListener('keydown', (e) => {
  if (desk?.isOpen() && desk.key(e)) return; if (reader.isOpen() && reader.key(e)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (apps.isOpen()) apps.close(); return openPalette(); }
  if (apps.isOpen()) { if (e.key === 'Escape') apps.close(); return; }
  if (e.key === 'Escape' && $('#settings.on')) return closeSettings(); if (work.isOpen()) { if (e.key === 'Escape') work.close(); return; }
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && view === 'board') { e.preventDefault(); return wboard.undo(); }
  if (e.key === '/') { e.preventDefault(); return openPalette(); }
  if (e.key === ',' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); return openSettings(); } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (pickupOpen()) closePickup(); else if (document.querySelector('.panel.on')) closeAll(); else if (desktopOpen()) closeDesktop(); else if (view === 'plan' && plan.state.full) plan.full(false); else if (sheetOpen()) closeSheet(); else if (deckBig) bigDeck(false); else if (wboard.state.full && !narrow()) wboard.setFull(false); else if (view === 'wall' && wall.selected()) wall.act('w-done'); else if (view !== 'room') goBack(); return; }
  if (view === 'wall' && wall.selected()) { const k = { Delete: 'w-down', Backspace: 'w-down', '+': 'w-big', '=': 'w-big', '-': 'w-small', Enter: 'w-done' }[e.key]; if (k) { e.preventDefault(); return wall.act(k); } }
  const c = e.key.toLowerCase(); if (c === 'd' && APP) return toggleDesktop(); if (c === 'w' && APP) { e.preventDefault(); return apps.open(); } if (c === 'l') return leftOff(); if (c === 'a') { e.preventDefault(); return work.open(); } if (c === 'n') { e.preventDefault(); return openPalette('note'); } if (c === 'm') return MU.toggle();
  if (view === 'kick' && e.key === ' ') { e.preventDefault(); return; }
  if (view === 'library' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return bookAct('read'); }
  if (view === 'flip' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return launch(flip.current().to); }
  if (view === 'board' && deckMode && ['ArrowLeft', 'ArrowRight', ' ', 'Enter', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key) && !/BUTTON|A/.test(e.target.tagName)) { e.preventDefault(); deckFrame.contentWindow?.postMessage({ room: 'key', key: e.key, shift: e.shiftKey }, '*'); return; }
  if (e.key.startsWith('Arrow')) { e.preventDefault(); if (['flip', 'ledger', 'library'].includes(view) && /Left|Right/.test(e.key)) return ({ flip, ledger, library })[view].step(e.key === 'ArrowLeft' ? -1 : 1); if (view === 'place') return neighbour(e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0); return { ArrowLeft: () => step(-1), ArrowRight: () => step(1), ArrowUp: () => zoomStep(1), ArrowDown: () => zoomStep(-1) }[e.key](); }
  if (c === 'w' && wins.ready()) return wins.open(); const k = { 1: 'room', 2: 'shelf', 3: 'wall', 4: 'bench', 5: 'board' }[e.key]; if (k) goTo(k);
  const m = { b: 'build', s: 'sell', c: 'create', o: 'ops' }[c]; if (m) switchMode(m);
});

/* ---------------- pointer ---------------- */
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); const mouse = { x: 0, y: 0 }, par = { x: 0, y: 0 };
function aim(cx, cy) { ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam()); return ray; }
const seen = (h) => { let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; } return true; }; // a ray also finds hidden things
function pick(cx, cy, list) { return aim(cx, cy).intersectObjects(list, true).find(seen); }
function pickZone(cx, cy) { const r = aim(cx, cy).ray; return ray.intersectObjects([ball, ...Object.keys(zones).filter((z) => !zoneBoxes[z] || r.intersectsBox(zoneBoxes[z])).map((z) => zones[z])], true).find(seen); }
function findAction(o) { while (o) { if (o.userData.action) return o; o = o.parent; } return null; }
const boxTip = () => { const n = wins.list().length; return n ? n + (n === 1 ? ' open window' : ' open windows') + ' · W' : 'No open windows'; }; const tip = $('#tip'); const showTip = (t, e) => { if (!t || PHONE || view === 'clock') { tip.style.opacity = 0; return; } tip.textContent = t; tip.style.transform = `translate(${Math.min(e.clientX + 14, innerWidth - 230)}px, ${e.clientY + 18}px)`; tip.style.opacity = 1; };
const cellTip = (c) => (c.r.special === 'new' ? 'New room on ' + P.floorOf(c.floor).name : c.r.special === 'more' ? 'More rooms' : c.id === '_studio' ? 'Room · your desktop' : c.id === '_mail' ? 'Mail' : c.r.name + ' · ' + P.STATES[c.r.state]); let hoverCell = null;
canvas.addEventListener('pointermove', (e) => {
  mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; if (sc === 'den') { canvas.style.cursor = den.move(aim(e.clientX, e.clientY).ray, e) ? 'pointer' : 'default'; return; } if (tween) return;
  if (sc === 'house') { const c = house.pick(aim(e.clientX, e.clientY).ray); canvas.style.cursor = c ? 'pointer' : 'default'; if (c !== hoverCell && !PHONE) { [hoverCell, c].forEach((x) => { if (x) x.want = x.r.state === 'on' ? 1 : x.r.state === 'needs_you' ? 0.8 : x === c && !['new', 'more'].includes(x.r.special) ? 0.55 : 0; }); hoverCell = c; } showTip(c && view === 'house' ? cellTip(c) : '', e); return kick(); }
  gazeAt(e.clientX, e.clientY);
  if (view === 'room') {
    if (pet.here() && pick(e.clientX, e.clientY, [pet.group])) { if (hoverZone) { hoverZone = null; placeOverlay(true); } canvas.style.cursor = 'pointer'; tip.style.opacity = 0; return; } const q = pick(e.clientX, e.clientY, [parcel.object(), radio.group].filter(Boolean)), h = q && q.object.userData.zone ? q : pickZone(e.clientX, e.clientY); if (pick(e.clientX, e.clientY, [wins.root])) { if (hoverZone) { hoverZone = null; placeOverlay(true); } canvas.style.cursor = 'pointer'; return showTip(boxTip(), e); } const z = h ? h.object.userData.zone : null;
    if (z !== hoverZone) { hoverZone = z; canvas.style.cursor = z ? 'pointer' : 'default'; placeOverlay(true); }
    tip.style.opacity = 0; if (!custom.parallax) return;
  } else if (view === 'kick') { canvas.style.cursor = 'pointer'; return; }
  else if (view === 'library') { let q = pick(e.clientX, e.clientY, library.cards())?.object; while (q && !q.userData.book) q = q.parent; canvas.style.cursor = q ? 'pointer' : 'default'; showTip(q && q !== library.cards()[library.state.at] ? q.userData.book.t : '', e); return; }
  else { const h = pick(e.clientX, e.clientY, actions); const a = h && findAction(h.object); canvas.style.cursor = a ? 'pointer' : 'default'; showTip(a === wins.root ? boxTip() : a ? a.userData.action.title : '', e); }
  kick();
});
function tapHouse(c) {
  if (!c) { if (sheetOpen()) closeSheet(); return; } if (c.id === '_studio') return goTo('room'); if (c.id === '_mail') { house.liftTo('ops'); return openInbox(); } if (c.r.special === 'new') return newRoom(c.floor);
  if (c.r.special === 'more') { const ids = new Set(house.cells.map((x) => x.id)); const rest = P.roomsOn(c.floor).filter((r) => !ids.has(r.id)); return openRoom(rest[0].id); } if (c.r.special === 'shelf') return goTo('shelf'); if (c.r.special) return goTo(c.r.special); round = null; visit(c.id, { house: 1 });
}
function newRoom(floor = 'build') { const id = P.newId('r'); P.saveRoom({ id, floor, name: 'New project', state: 'on', next: '', left: '', trail: [], links: [], bp: '', order: Date.now() }); roomsChanged(floor, true); visit(id); setTimeout(() => { const n = $('#r-name'); n?.focus(); n?.select(); }, 60); }
canvas.addEventListener('pointerdown', (e) => { if (view === 'kick' && !tween) game.hit(aim(e.clientX, e.clientY).ray); });
let flipped = false; canvas.addEventListener('pointerdown', (e) => { flipped = false; if (view === 'flip' && !tween && !e.button) flip.down(e.clientX); if (view === 'library' && !tween && !e.button) library.down(e.clientX); }); canvas.addEventListener('pointermove', (e) => { if (view === 'flip') flip.move(e.clientX); if (view === 'library') library.move(e.clientX); }); const flipUp = () => { if (flip.up() || library.up()) flipped = true; }; addEventListener('pointerup', flipUp); addEventListener('pointercancel', flipUp);
// on the aspirations board: drag a picture to move it, tap it to pick it up
canvas.addEventListener('pointerdown', (e) => { if (view !== 'wall' || tween || e.button) return; if (wall.down(e)) try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } });
canvas.addEventListener('pointermove', (e) => { if (view === 'wall') { if (wall.move(e)) canvas.style.cursor = 'grabbing'; else if (!tween && !PHONE && wall.under(e)) { canvas.style.cursor = 'grab'; showTip('Drag to move, tap to change', e); } } });
const wallUp = () => { if (wall.up()) canvas.style.cursor = 'grab'; }; canvas.addEventListener('pointerup', wallUp); canvas.addEventListener('pointercancel', wallUp);
// the radio's knob turns; a page on the mat lifts while you hold it
canvas.addEventListener('pointerdown', (e) => {
  if (tween || e.button || sc !== 'room') return;
  if (view === 'mat') { const a = findAction(pick(e.clientX, e.clientY, mats.state.items)?.object); if (a?.userData.peek) { const b = new THREE.Box3().setFromObject(a), c = [b.min, b.max, new THREE.Vector3(b.min.x, b.max.y, b.max.z), new THREE.Vector3(b.max.x, b.min.y, b.min.z)].map((v) => { const s = project(v); return [s.x, s.y]; }), xs = c.map((s) => s[0]), ys = c.map((s) => s[1]); holdFile(e, a.userData.peek, { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }); } }
  if (view === 'radio' && pick(e.clientX, e.clientY, [radio.knob, radio.panel])) { knobbing = true; canvas.setPointerCapture(e.pointerId); turnKnob(e); }
});
let knobbing = false; function turnKnob(e) { radio.panel.getWorldDirection(dialN); radio.panel.getWorldPosition(dialPt); dialPlane.setFromNormalAndCoplanarPoint(dialN, dialPt); const p = aim(e.clientX, e.clientY).ray.intersectPlane(dialPlane, dialPt); if (p) radio.drag(p); bar2(); }
canvas.addEventListener('pointermove', (e) => { if (knobbing) turnKnob(e); });
const letGo = () => { knobbing = false; }; canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo);
canvas.addEventListener('click', (e) => { tip.style.opacity = 0;
  if (sc === 'den') return; if (tween || moved || ate()) return; if (sc === 'house') return tapHouse(house.pick(aim(e.clientX, e.clientY).ray));
  if (view === 'room' && pet.here() && pick(e.clientX, e.clientY, [pet.group])) return goTo('den'); if (view === 'room' && pick(e.clientX, e.clientY, [wins.root])) return wins.open();
  if (view === 'room') { const o = parcel.object(); if (o && pick(e.clientX, e.clientY, [o])) return goTo('parcel'); const h = pickZone(e.clientX, e.clientY); if (!h) return pickupOpen() ? closePickup() : undefined; if (h.object === ball) return goTo('kick'); return goTo(h.object.userData.zone); }
  if (view === 'library') { if (flipped) { flipped = false; return; } let q = pick(e.clientX, e.clientY, library.cards())?.object; while (q && !q.userData.book) q = q.parent; const i = library.cards().indexOf(q); if (i < 0) return; return i === library.state.at ? bookAct('read') : library.to(i); }
  if (view === 'flip') { if (flipped) { flipped = false; return; } const q = pick(e.clientX, e.clientY, flip.cards()), i = q?.object.userData.flip; if (i === undefined) return; return i === flip.state.at ? launch(flip.current().to) : flip.to(i); }
  if (view === 'kick') return; if (view === 'wall' && wall.ate()) return; const h = pick(e.clientX, e.clientY, actions); const a = h && findAction(h.object);
  if (!a) { if (sheetOpen()) closeSheet(); return; } const u = a.userData; if (a === wins.root) return wins.open();
  if (u.modeKey) return u.modeKey === mode ? editBox(mode) : switchMode(u.modeKey); if (u.block) { liftBlock(a); return openBlock(u.blockData, { x: e.clientX, y: e.clientY }); } if (a === tray) return letters.read(letters.kindAt(h.point)); if (u.matTap) return u.matTap(u.local ? a.worldToLocal(h.point.clone()) : null); if (a === mats.roll) return rollUp(); if (a === mats.slab) return view === 'mat' ? openRoom(mats.state.id) : goTo('mat'); if (u.drawer !== undefined) { const id = mats.ids()[u.drawer]; return !id ? newRoom() : id === mats.state.id ? rollUp() : rollOut(id); }
  if (a === pet.group) return goTo('den'); if (u.closing) return closing.tap(); if (u.parcel) return goTo('parcel'); if (u.tag) return goTo('tag'); if (a === radio.group) return view === 'radio' ? undefined : goTo('radio'); if (u.focusCard) return; if (a === focus.lamp) { if (clock.running()) return clock.stop(); return clock.set(50, 'Focus'); } if (u.blueprint) return unrollPlan(u.blueprint.id); if (u.ball) return goTo('kick'); if (u.music) { goTo('lava'); if (!MU.music.on && view === 'lava') MU.toggle(); return; }
  if (u.film) return makeFilm(); if (u.library) return goTo('library'); if (u.thing) { if (u.thing === '+') return openThing(P.newId('t')); pullCase(u.thing); return openThing(u.thing); }
  if (u.level) return start.pick(u.level); if (a === stand && level() === 1) return oneThing();
  if (a === ledger.root) { if (view !== 'ledger') return goTo('ledger'); const w = ledger.tap(h.point); return w ? ledgerAct(w) : undefined; }
  if (a === stand) { if (view !== 'today') return goTo('today'); const w = day.partOf(h.object); if (w === 'date' || !todayList()[w]) return writeToday(); const it = day.tick(w); if (it?.done) { const l = DAY.today().items; toast(l.every((q) => q.done) ? 'All done for today' : 'Done', l.every((q) => q.done) ? 'The bead for today is green.' : it.t); } return bar2(); } if (a === clock.group) return view === 'clock' ? undefined : goTo('clock');
  if (u.project) return visit(u.project);
  const target = getShelf()[u.action.title]; if (target) { openTarget(target).then((x) => toast(x.ok ? 'Opening ' + u.action.title : 'Not opened', x.ok ? '' : x.msg)); return; }
  openSettings('shelf'); toast('Choose what “' + u.action.title + '” opens');
});
let lifted = null; function liftBlock(g) { if (lifted && lifted !== g) lowerBlock(); lifted = g; const i = g.userData.block.i, p = slotPos[i]; animate(reduced() ? 1 : 420, (k) => { const e = backOut(k); g.position.set(p.x, p.y + 0.085 * e, p.z + 0.03 * e); g.rotation.x = 0.42 * e; }); const w = setInterval(() => { if (!document.querySelector('#block.on')) { clearInterval(w); lowerBlock(); } }, 160); }
function lowerBlock() { const g = lifted; if (!g) return; lifted = null; const p = slotPos[g.userData.block.i], y = g.position.y, z = g.position.z, r = g.rotation.x; animate(reduced() ? 1 : 300, (k) => { const e = 1 - Math.pow(1 - k, 3); g.position.set(p.x, y + (p.y - y) * e, z + (p.z - z) * e); g.rotation.x = r * (1 - e); }); }
function slideOut(o) { const x = o.userData.x0 ?? (o.userData.x0 = o.position.x); animate(reduced() ? 1 : 900, (k) => { const e = Math.sin(Math.min(1, k) * Math.PI); o.position.x = x + e * 0.12; o.rotation.z = -e * 0.12; if (k >= 1) { o.position.x = x; o.rotation.z = 0; } }); }
let toastT; const focusHolds = new Set(['New in Downloads']); // these wait while you focus
function toast(t, s = '', act) { if (focusHolds.has(t) && focus.hold(t, s)) return; const el = $('#toast'), b = el.querySelector('button'); b.hidden = !act; b.textContent = act?.label || ''; b.onclick = act ? () => { el.classList.remove('on'); act.fn(); } : null; el.querySelector('b').textContent = t; el.querySelector('span').textContent = s || ''; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), act ? 6000 : 2800); }

/* ---------------- photo drop ---------------- */
function saveLocal(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
function fetchStored(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dropping'); });
addEventListener('dragleave', () => document.body.classList.remove('dropping'));
addEventListener('drop', async (e) => {
  e.preventDefault(); document.body.classList.remove('dropping');
  const all = [...(e.dataTransfer.files || [])]; if (!all.length) return; if (desk?.isOpen()) return desk.files(all);
  if (view === 'library') { const l = all.filter((x) => /\.(pdf|epub)$/i.test(x.name)); return l.length ? addBooks(l) : toast('Not added', 'Books are PDF or EPUB files.'); }
  const img = all.find((x) => x.type.startsWith('image/')); const onDrawer = e.target.closest && e.target.closest('#desk');
  if (APP?.houseDrop && sc === 'house') { const c = house.pick(aim(e.clientX, e.clientY).ray); const r = c && P.room(c.id); if (r) { const x = await APP.houseDrop(P.floorOf(r.floor).name, r.name, all.map((f) => APP.pathFor(f)).filter(Boolean)); toast(x.copied ? 'Put in ' + r.name : 'Nothing copied', x.copied ? x.copied + ' item' + (x.copied > 1 ? 's' : '') : x.error || ''); return visit(r.id, { house: 1 }); } }
  if (APP?.houseDrop && sc === 'room' && !onDrawer) { // on an open project, or on its box on the shelf: a copy goes in the project's own folder
    let id = e.target.closest?.('#sheet') ? openId() : null; if (!id && e.target === canvas && projObjs.length) { let o = pick(e.clientX, e.clientY, projObjs)?.object; while (o && !o.userData.project) o = o.parent; id = o?.userData.project; }
    const r = id && P.room(id); if (r) { const x = await APP.houseDrop(P.floorOf(r.floor).name, r.name, all.map((f) => APP.pathFor(f)).filter(Boolean)); toast(x.copied ? 'Copied into ' + r.name : 'Nothing copied', x.copied ? x.copied + ' item' + (x.copied > 1 ? 's' : '') : x.error || ''); return openRoom(r.id); }
  }
  if (!onDrawer && sc === 'room' && img && e.target === canvas && view === 'wall') { // on a picture it takes its place, on the cork it's pinned there
    const at = wall.under(e), w = wall.where(e); try { for (const f of all.filter((x) => x.type.startsWith('image/')).slice(0, 6)) { const u = await readFile(f); if (at && all.length === 1) await wall.onto(at, u); else await wall.addPicture(u, all.length === 1 ? w : null); } } catch (x) { toast('Not added', x.message); } return; }
  if (APP) { const res = await APP.dropToDesktop(all.map((f) => APP.pathFor(f)).filter(Boolean)); toast(res.copied ? 'Copied to your Desktop' : 'Nothing copied', res.copied ? res.copied + ' item' + (res.copied > 1 ? 's' : '') : 'It may already be on the Desktop.'); openDesktop(); return; }
  if (img) goTo('wall'); toast('Drop pictures on the board', 'Drop one on the cork to pin it, or on a picture to swap it.');
});
document.body.dataset.drop = APP ? 'Drop on a project to keep it there · on the aspirations board to pin it · anywhere else for the Desktop' : 'Drop on the aspirations board to pin it';
canvas.addEventListener('contextmenu', (e) => { if (!APP) return; e.preventDefault(); APP.roomMenu(); });

/* ---------------- gestures: swipe sideways to walk, swipe or pinch to zoom ---------------- */
// Left to right as you face the back wall. A touchpad swipe, a mouse wheel, a touchscreen drag and the arrow keys all work.
const G = { x: 0, y: 0, last: 0, lock: 0 }; const G_TH = 100;
const UP = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(), rightV = new THREE.Vector3();
const modalOpen = () => document.querySelector('#settings.on, #palette.on, #inbox.on, #blueprint.on, #aideck.on, #slot.on, #gallery.on, #writer.on, #work.on, #apps.on');
const denUp = () => { if (sc === 'den') den.up(); }; canvas.addEventListener('pointerup', denUp); canvas.addEventListener('pointercancel', denUp);
const gliding = (v) => sc === 'room' && !['flip', 'ledger', 'plan', 'kick'].includes(v); // these turn pages or have their own hands
const nextTo = (v, axis, dir) => { if (v.startsWith('den/')) { const n = axis === 'x' && den.next(v.slice(4), dir); return n ? 'den/' + n : null; } if (axis === 'x') return v === 'room' ? (dir > 0 ? 'board' : 'shelf') : ZONES[ZONES.indexOf(PARENT[v] || v) + dir] || null; if (dir < 0) return v === 'room' ? hoverZone || 'bench' : null; return v === 'room' ? null : PARENT[v] || 'room'; };
glide = createGlide({ cur, pose: (v) => goal(v), next: nextTo, commit: (v) => (v.startsWith('den/') ? den.arrive(v.slice(4)) : goTo(v, { glide: 1 })), kick, reduced, speed: () => lsGet('scrollSpeed', 1) });
const handsFull = () => modalOpen() || dialing || knobbing || wall.dragging() || wins.isOpen() || isPeeking() || reader.isOpen() || desk?.isOpen() || view === 'kick' || (view === 'plan' && plan.state.full) || (view === 'den' && den.busy());
function gesture(dx, dy, pinch, click) {
  const now = performance.now(); if (handsFull()) return;
  if (view === 'den' && !click && !pinch && (glide.state.on || Math.abs(dx) > Math.abs(dy))) { tween = null; return glide.wheel(dx, 0, 'den/' + den.state.spot); }
  if (gliding(view) && !click) { tween = null; if (pinch) return glide.wheel(0, dy * 6, view); return glide.wheel(dx, dy, view); }
  if (now < G.lock) { G.lock = Math.max(G.lock, now + (view === 'library' ? 0 : 130)); return; } // pages and floors: one swipe, one step
  if (pinch) dy *= 5; if (Math.abs(dx) >= Math.abs(dy)) G.x += dx; else G.y += dy; G.last = now;
  const th = click ? 40 : G_TH; if (Math.abs(G.x) >= th) step(Math.sign(G.x)); else if (Math.abs(G.y) >= th) zoomStep(G.y < 0 ? 1 : -1); kick();
}
function neighbour(dx, dy) { const c = house.cell(placeId); if (!c) return; const ok = (x) => !['new', 'more'].includes(x.r.special); if (dx) { const row = house.cells.filter((x) => x.floor === c.floor && ok(x)); const n = row[row.indexOf(c) + dx]; if (n && P.room(n.id) && !P.room(n.id).special) return visit(n.id, { house: 1 }); return; } const fl = P.FLOORS.map((f) => f.id); let i = fl.indexOf(c.floor) + dy; while (fl[i]) { const row = house.cells.filter((x) => x.floor === fl[i] && P.room(x.id) && !P.room(x.id).special); if (row.length) return visit(row.sort((a, b) => Math.abs(a.x0 - c.x0) - Math.abs(b.x0 - c.x0))[0].id, { house: 1 }); i += dy; } }
function step(dir) {
  if (view === 'den') { denGo(den.next(den.state.spot, dir)); G.lock = performance.now() + 260; G.x = 0; return; } if (['flip', 'ledger', 'library'].includes(view)) { ({ flip, ledger, library })[view].step(dir); G.lock = performance.now() + (view === 'library' ? 60 : 260); G.x = 0; return; }
  let to = null; if (view === 'place') { neighbour(dir, 0); to = 1; } else if (view !== 'house') { to = view === 'room' ? (dir > 0 ? 'board' : 'shelf') : ZONES[ZONES.indexOf(PARENT[view] || view) + dir]; if (to) goTo(to); }
  G.lock = performance.now() + (to ? 450 : 300);
}
function zoomStep(dir) {
  let to = null; if (dir > 0) { if (view === 'house') { if (hoverCell && !PHONE) { tapHouse(hoverCell); to = 1; } else to = 'room'; } else if (view === 'room') to = hoverZone || 'bench'; } else if (view === 'place') { closeSheet(); to = 1; } else if (view !== 'house') { if (view === 'plan') { plan.close(); to = 1; } else if (view === 'flip') to = flip.state.home; else if (view !== 'room') to = PARENT[view] || 'room'; }
  if (typeof to === 'string') goTo(to); G.lock = performance.now() + (to ? 500 : 300);
}
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (view === 'radio') { radio.change(radio.state.v - Math.sign(e.deltaY) * 0.02); return bar2(); } const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1; gesture(e.deltaX * k, e.deltaY * k, e.ctrlKey, !e.ctrlKey && notched(e)); }, { passive: false });
addEventListener('message', (e) => { const d = e.data; if (e.source !== deckFrame.contentWindow || !d) return; if (d.room === 'snap' && slide.wait) return; if (d.room === 'snap' && typeof d.url === 'string' && /^data:image\/(webp|jpeg|png);base64,/.test(d.url)) return takeSlide(d.url, Array.isArray(d.pos) ? d.pos.map(Number) : null); if (d.room === 'full') return bigDeck(); if (d.room === 'key') { if (d.key === 'escape') return deckBig ? bigDeck(false) : goBack(); return openPalette(); } if (d.room === 'ready') { slide.wait = false; deckN = Number(d.n) || 0; if (slide.pos) deckFrame.contentWindow.postMessage({ room: 'go', pos: slide.pos }, '*'); return; } if (d.room !== 'wheel') return; const k = d.mode === 1 ? 33 : 1; offBoard(Number(d.dx) * k || 0, Number(d.dy) * k || 0, !!d.pinch); });
const touch = new Map(); let tPrev = null, tDist = 0, moved = false, downAt = null;
const centroid = () => { let x = 0, y = 0; touch.forEach((p) => { x += p.x; y += p.y; }); return touch.size ? { x: x / touch.size, y: y / touch.size } : null; }; const spread = () => { const [a, b] = [...touch.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
canvas.addEventListener('pointerdown', (e) => { if (sc === 'den' && !e.button) den.down(aim(e.clientX, e.clientY).ray, e); moved = false; downAt = { x: e.clientX, y: e.clientY }; if (e.pointerType !== 'touch') return; touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); tPrev = centroid(); tDist = spread(); });
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch' || !touch.has(e.pointerId)) return; if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 12) moved = true; if (view === 'kick') return;
  touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); const c = centroid(); if (sc === 'den') { if (!den.state.down && tPrev && moved && !den.busy()) { tween = null; glide.move(-(c.x - tPrev.x) / (innerWidth * 0.82), 'x', 'den/' + den.state.spot); } tPrev = c; return; } if (dialing || wall.dragging() || view === 'flip' || view === 'library') { tPrev = c; return; }
  if (touch.size === 2) { const d = spread(); if (tDist) { if (gliding(view) && !handsFull()) { tween = null; glide.move((tDist - d) / 260, 'y', view); } else gesture(0, (tDist - d) * 1.3, false); } tDist = d; }
  else if (tPrev && moved && gliding(view) && !handsFull()) { const dx = -(c.x - tPrev.x), dy = -(c.y - tPrev.y), ax = glide.state.on && glide.state.goal === null ? glide.state.axis : Math.abs(e.clientX - downAt.x) >= Math.abs(e.clientY - downAt.y) ? 'x' : 'y'; tween = null; glide.move(ax === 'x' ? dx / (innerWidth * 0.82) : dy / (innerHeight * 0.5), ax, view); }
  else if (tPrev && !gliding(view)) gesture(-(c.x - tPrev.x) * 1.8, (view === 'house' ? -1 : 1) * -(c.y - tPrev.y) * 1.3, false);
  tPrev = c;
});
const touchEnd = (e) => { if (touch.delete(e.pointerId) && !touch.size) glide.release(); tPrev = centroid(); tDist = spread(); }; canvas.addEventListener('pointerup', touchEnd); canvas.addEventListener('pointercancel', touchEnd);

/* ---------------- loop (renders only when something changes) ---------------- */
// While the camera or the blocks move, the costly passes (contact shadows, glow) pause; one full frame is drawn when it settles.
var dirty = true, frames = 0, moving = false, wasMoving = false, lastT = 0, lavaT = 0;
function kick() { dirty = true; } let resting = false; // a program covers the whole screen: stop drawing until it's gone
function shadowsDirty() { renderer.shadowMap.needsUpdate = true; kick(); }
const look = new THREE.Vector3(); const off = new THREE.Vector3(); const shift = { x: 0, y: 0 };
function aimCamera() {
  if (SHOT && window.__cine) return window.__cine(cam()); // the showreel flies its own camera
  const c = cam(); const s = sc === 'house' ? 9 : 1; c.position.copy(cur.pos).add(off.set(par.x * 0.22 * s, -par.y * 0.1 * s, 0)); look.copy(cur.at).add(off.set(par.x * 0.08, -par.y * 0.04, 0));
  if (G.x || G.y) { const gx = Math.max(-1.25, Math.min(1.25, G.x / G_TH)), gy = Math.max(-1.25, Math.min(1.25, G.y / G_TH)), z = sc === 'house' ? 5 : 1; fwd.copy(cur.at).sub(cur.pos).normalize(); rightV.crossVectors(fwd, UP).normalize(); c.position.addScaledVector(rightV, gx * 0.1 * z).addScaledVector(fwd, -gy * 0.22 * z); look.addScaledVector(rightV, gx * (sc === 'house' ? 0.3 : 0.55)); }
  c.lookAt(look); if (c.fov !== cur.fov) { c.fov = cur.fov; c.updateProjectionMatrix(); }
  if (sc === 'room' && (shift.x || shift.y || camera.view?.enabled)) { if (shift.x || shift.y) camera.setViewOffset(innerWidth, innerHeight, shift.x, shift.y, innerWidth, innerHeight); else camera.clearViewOffset(); }
}
let slowMs = 8, wasRaw = 0;
function renderNow() { gtao.enabled = perf.ao && sc !== 'library' && sc !== 'den'; bloom.enabled = perf.bloom; aimCamera(); composer.render(); }
function frame(now) {
  requestAnimationFrame(frame); if (resting || desk?.isOpen()) { lastT = now; return; } if (power.saver && now - lastT < 30) return; // saver: 30 pictures a second at most
  const dt = Math.min(0.06, (now - lastT) / 1000); lastT = now; moving = false;
  if (tween) {
    const t = tween; const k = Math.min(1, (now - t.t0) / t.dur), e = ease(k);
    cur.pos.lerpVectors(t.fromP, t.toP, e); cur.at.lerpVectors(t.fromA, t.toA, e); cur.fov = t.fromF + (t.toF - t.fromF) * e;
    dirty = true; moving = true; if (k >= 1) { tween = null; if (t.done) t.done(); else if (view === 'kick' && !game.S.on) game.start(); }
  }
  if (glide.frame(now, dt)) { dirty = true; moving = true; }
  const pz = ['room', 'house', 'place', 'lava'].includes(view) && !SHOT && !PHONE && custom.parallax; const tx = pz ? mouse.x : 0, ty = pz ? mouse.y : 0;
  const nx = par.x + (tx - par.x) * 0.08, ny = par.y + (ty - par.y) * 0.08;
  if (Math.abs(nx - par.x) + Math.abs(ny - par.y) > 0.0006) { dirty = true; moving = true; par.x = nx; par.y = ny; }
  if (anims.length) { runAnims(now); dirty = true; moving = true; renderer.shadowMap.needsUpdate = true; }
  if (G.x || G.y) { // swipe preview: the camera leans toward where you're going, then springs back
    if (now - G.last > 200 || now < G.lock) { const f = Math.pow(0.8, Math.min(4, (now - (G.t || now)) / 16)); G.x *= f; G.y *= f; if (Math.abs(G.x) < 0.5) G.x = 0; if (Math.abs(G.y) < 0.5) G.y = 0; }
    G.t = now; dirty = true; moving = true;
  } else G.t = now;
  { const on = sheetOpen() && sc === 'room'; const gx = on && !narrow() ? 210 : 0, gy = on && narrow() ? innerHeight * 0.27 : 0; const dx = gx - shift.x, dy = gy - shift.y; if (Math.abs(dx) + Math.abs(dy) > 0.5) { const f = reduced() ? 1 : 1 - Math.pow(0.86, dt * 60); shift.x += dx * f; shift.y += dy * f; dirty = true; moving = true; } else if (dx || dy) { shift.x = gx; shift.y = gy; dirty = true; } }
  if (sc === 'house') { if (house.update(now)) { dirty = true; if (house.lifting) moving = true; } if (house.shadow) { house.shadow = false; renderer.shadowMap.needsUpdate = true; } }
  else {
    if (Math.abs(amb - ambGoal) > 0.004) { lightRoom(amb + (ambGoal - amb) * 0.07); dirty = true; }
    if (sc === 'den') { den.frame(now, cur.pos.x); dirty = true; }
    if (petMoved(now)) dirty = true;
    if (game.update(dt)) { dirty = true; moving = true; renderer.shadowMap.needsUpdate = true; }
    // the lamp moves only where you can see it, at half the frame rate unless music is on
    if (!SHOT && ['lava', 'shelf', 'room'].includes(view) && (MU.music.on || view === 'lava') && now - lavaT > (MU.music.on ? 15 : 32)) { const lv = MU.levels(); lava.update(Math.min(0.06, (now - lavaT) / 1000), lv, 1 - amb); lavaT = now; cones.forEach((c) => { c.scale.set(1 + lv.bass * 0.18, 1 + lv.bass * 2.4, 1 + lv.bass * 0.18); }); dirty = true; if (MU.music.on) moving = true; }
  }
  if (!moving && wasMoving) { dirty = true; renderer.shadowMap.needsUpdate = true; }
  wasMoving = moving; if (!dirty) return;
  if (moving && wasRaw) slowMs += (Math.min(80, now - wasRaw) - slowMs) * 0.06; wasRaw = moving ? now : 0; const lite = moving && (perf.runs !== 'beautiful' || slowMs > 15.5); /* smooth movement comes before glow */ gtao.enabled = perf.ao && !lite && sc !== 'library' && sc !== 'den'; bloom.enabled = perf.bloom && !lite;
  aimCamera(); composer.render(); placeOverlay(!tween && !glide.state.on); dirty = false; frames++;
  if (frames === 1) { document.body.classList.add('ready'); requestAnimationFrame(() => (window.muriIntro ? window.muriIntro.ready() : document.body.classList.add('opened'))); }
}
function onResize() {
  [camera, house.camera, library.camera, den.camera].forEach((c) => { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); document.body.classList.toggle('narrow', narrow());
  if (started) { if (houseUp) house.layout(); snap(goal(view)); updateHud(); } kick();
}
addEventListener('resize', onResize);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { updateClock(); tickLight(true); kick(); } });

/* ---------------- top bar + boot ---------------- */
function topClock() { const d = new Date(); $('#clock').textContent = narrow() ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ' · ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
topClock(); setInterval(() => { topClock(); updateClock(); }, 20000); setInterval(() => tickLight(true), 300000);
kv.on((key, v) => { // something changed on another device
  if (fromSync(key, v)) { if (key === 'set-custom') appHooks.customChanged(); else if (key === 'set-modes') { loadModes(); modesChanged(); } else if (key === 'set-light') tickLight(true); else if (key === 'set-closing') closing.check(); else refresh(true); return; }
  if (key === 'thoughts') { refresh(true); if (sheetOpen()) refreshSheet(); } if (key === 'rooms') { refreshPickup(); if (houseUp) house.rebuild(); updateProjects(); countMail(); refreshSheet(); kick(); } if (key === 'things') updateCases();
});
async function boot(saved) {
  await canvasReady; MODES.forEach((m) => { keyTex[m].forEach((k) => k.dispose()); keyTex[m] = [keyCanvas(m, false), keyCanvas(m, true)]; }); paintKeys(); if (saved?.mode && MODES.includes(saved.mode)) mode = saved.mode; if (saved?.view && known(saved.view) && !['plan', 'kick'].includes(saved.view)) view = saved.view;
  document.body.classList.toggle('narrow', narrow()); lightRoom(dayNow()); ambGoal = amb; applyMurals(); rug.visible = custom.rug !== false; try { await refresh(true); } catch (e) { console.error('refresh failed', e.stack || e); } paintKeys(); updateProjects(); updateCases(); mats.refresh(); radio.set({ b: batt ? batt.level : 1, plug: batt ? batt.charging : true }); radio.paint(); batt?.addEventListener('levelchange', () => radio.set({ b: batt.level })); batt?.addEventListener('chargingchange', () => { radio.set({ plug: batt.charging }); }); clock.repaint(); clock.tick(false); lava.update(0.1, MU.levels(), 1 - amb); wboard.repaintTexture(); computeZoneBoxes(); countMail();
  const inHouse = view === 'house'; if (inHouse) buildHouse(); setScene(inHouse ? 'house' : 'room'); snap(goal(view)); started = true; pet.reload().then(() => pet.follow(sc === 'room' ? view : '', view === 'room' ? '' : comes(view))); updateHud(); shadowsDirty(); initPeek(); setLevel(); syncFocus(); const fresh = !chosen() && !SHOT, morning = !fresh && closing.morning(); if (fresh) { clear('start', true); (window.muriIntro?.opened || Promise.resolve()).then(() => setTimeout(() => { start.open(true); }, reduced() ? 100 : 1500)); } if (!fresh) { const m = lsGet('mat', ''); if (m && P.room(m) && !morning && !focus.state.on) mats.open(m); else closing.check(true); } setInterval(() => closing.check(), 60000);
  if (inHouse && !SHOT && !saved && !reduced()) house.intro(); if (view === 'room' && !SHOT && !saved && !reduced()) { const g = goal('room'); snap({ pos: g.pos.clone().add(new THREE.Vector3(0, 0.05, 0.9)), at: g.at, fov: g.fov }); (window.muriIntro?.opened || Promise.resolve()).then(() => { if (view === 'room' && !tween) fly(goal('room'), 1700); }); }
  try { renderer.setRenderTarget(composer.renderTarget1); await warm(renderer, scene, camera); } catch (e) { /* compiled on first draw instead */ } renderer.setRenderTarget(null); // shaders build in the background, so the opening stays smooth
  if (morning && !SHOT && view === 'room') (window.muriIntro?.opened || Promise.resolve()).then(() => setTimeout(() => { if (view === 'room' && !sheetOpen() && !modalOpen()) goTo('card'); }, reduced() ? 200 : 2300));
  if (!SHOT && !saved && !fresh && !morning && level() > 1 && lsGet('leftCard', true) && !lsGet('mat', '')) (window.muriIntro?.opened || Promise.resolve()).then(() => setTimeout(() => { if (view === 'room' && !sheetOpen() && !modalOpen()) openPickup(); }, reduced() ? 200 : 1500));
  requestAnimationFrame(frame); if (APP) wireApp(); kv.connect(); if (setIn) (window.muriIntro?.opened || Promise.resolve()).then(() => setTimeout(() => toast(setIn.error ? 'Your setup wasn’t used' : 'Your room is set up', setIn.error || `${setIn.rooms} projects, ${setIn.blueprints} blueprints. Anything you had set yourself is as you left it.`), 900)); if (gmailOn()) loadGmail().then(() => refresh(true));
  setTimeout(() => adaptTick(true), SHOT ? 1e9 : APP ? 60000 : 6000); setInterval(() => adaptTick(), 600000);
  setInterval(() => { if (document.hidden) return; if (store.live) refresh(); }, 60000); setInterval(() => { if (!document.hidden && gmailOn()) loadGmail().then(() => refresh(true)); }, 300000);
}
let booted = false; const once = (s) => { if (booted) return; booted = true; boot(s); };
window.muriStep?.(0.7); manager.onProgress = (_u, n, all) => window.muriStep?.(0.7 + (0.25 * n) / Math.max(1, all)); manager.onLoad = () => { window.muriStep?.(0.95); if (hot?.ready) hot.ready((d) => once(d)); else once(hot?.data); }; setTimeout(() => once(hot?.data), 15000);
// After sleep, a graphics driver reset or a game taking the card, Windows can take the picture away. Set the room up again where you were.
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); resting = true; document.body.classList.add('redraw'); let n = []; try { n = JSON.parse(sessionStorage.getItem('muri.lost') || '[]').filter((t) => Date.now() - t < 300000); } catch (x) { /* no storage */ }
  const again = () => { try { sessionStorage.setItem('muri.lost', JSON.stringify([...n, Date.now()])); sessionStorage.setItem('muri.quiet', '1'); } catch (x) { /* no storage */ } location.reload(); };
  if (n.length < 3) setTimeout(again, 900); else toast('The picture stopped', 'Your graphics driver keeps resetting. Restart Muri from its icon near the clock.');
});
hot?.snapshot?.(() => ({ view: ['place', 'plan', 'kick'].includes(view) ? PARENT[view] || 'house' : view, mode }));
if (SHOT) window.__lab = { putAway: () => putAway(), memory, kick: () => kick(), clear, setLevel, goTo, switchMode, liftBlock, wboard, plan, caseObjs, projObjs, cones, shadows: () => shadowsDirty(), THREE, scene, camera, renderer, composer, renderPass, gtao, bloom, sun, hemi, winLight, frontFill, lampLight, M, room, bench, cork, murals, stool, tray, piles, stand, blockObjs, keyObjs, notebook: ledger.root, cup, crate, lamp, clock, clutter, wins, mats, focus, closing, radio, parcel, tag, letters, leaves, outside, glass, curtain, floor, lava, ball, rug, lightRoom, T, BX, BZ, Y, BTOP, BACK, RW, cur, rest: (v) => { resting = v; } };
if (SHOT) window.__house = { apps, den, speak, film: () => desk, makeFilm, pet, petSays, library, reader, BOOKS, adaptTick, ADAPT, refresh: () => refresh(true), SUG, workBrief, suggest, work, SAY, saveThought, ledger, LEDGER, flip, act, wall, day, DAY, editBox, writeToday, setDeck, slide, slideOn: () => wbSurface.material.map === slide.t && !!slide.t, project: (v) => project(v), stand, keyObjs, mode: () => mode, start, wins, mats, focus, closing, radio, parcel, tag, letters, clock, house, plan, wboard, game, MU, lava, goTo, visit, P, store, state: () => ({ view, sc, cam: [cur.pos.x, cur.pos.y, cur.pos.z], glide: glide.state, tween: !!tween, anims: anims.length }) };

/* ---------------- the check-up asks the room how it's doing, and can walk through it ---------------- */
const settle = async (ms = 400) => { const t = performance.now(); do await new Promise((r) => setTimeout(r, 80)); while ((tween || anims.length || mats.state.busy || switching) && performance.now() - t < 9000); await new Promise((r) => setTimeout(r, ms)); };
window.muriHealth = Object.assign(() => { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return { frames, view, looks: perf.runs, lines: LINES, gpu: x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '', size: [innerWidth, innerHeight, devicePixelRatio], lost: gl.isContextLost(), windows: wins.list().length }; }, {
  steps: () => ['room', 'bench', 'today', 'ledger', 'library', 'wall', 'shelf', 'board', 'mat', 'letter', 'radio', 'focus', 'card', 'tag', 'speed'],
  async run(s) {
    const n = frames; if (s === 'mat') await rollOut(mats.ids()[0]); else if (s === 'letter') { rollUp(); await settle(100); if (!store.items.length) return 'nothing in the inbox'; letters.read(); } else if (s === 'focus') { clock.set(25, 'Check-up'); goTo('card'); await settle(200); } else if (s === 'card') { clock.stop(); await settle(200); goTo('card'); }
    else if (s === view) kick(); else if (s === 'speed') { const px = new Uint8Array(4), gl = renderer.getContext(); goTo('room'); await settle(100); const t = performance.now(); renderer.info.autoReset = false; for (let i = 0; i < 20; i++) { renderer.info.reset(); renderNow(); } renderer.info.autoReset = true; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.round((performance.now() - t) / 2) / 10 + ' ms a frame, ' + renderer.info.render.calls + ' draws'; } else goTo(s);
    await settle(); return frames > n ? 'ok' : 'nothing was drawn';
  },
  async wake() { const n = frames; updateClock(); tickLight(true); shadowsDirty(); await new Promise((r) => setTimeout(r, 500)); if (!resting && frames === n) throw new Error('no frame'); return 'ok'; },
});

/* ---------------- memory is short and something covers the room: the pictures leave the graphics card, and go back on the next frame ---------------- */
function putAway() {
  const seen = new Set(), keep = (t) => !t?.isTexture || t.isRenderTargetTexture || t.isVideoTexture || t.isDataTexture || !t.image || (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap && !t.image.width);
  for (const sc3 of [scene, house.scene, library.scene, den.scene]) sc3?.traverse?.((o) => { for (const m of [o.material].flat()) if (m) for (const k in m) { const t = m[k]; if (t?.isTexture && !seen.has(t) && !keep(t)) { seen.add(t); t.dispose(); t.needsUpdate = true; } } });
  for (const t of [composer.renderTarget1, composer.renderTarget2]) t.dispose(); shadowsDirty(); return seen.size;
}

/* ---------------- desktop app (Muri for Windows) ---------------- */
async function wireApp() {
  APP.onDeep?.(() => { if (resting) putAway(); }); APP.onRest?.((r) => { resting = !!r; if (!r) { clock.repaint(); clockTick(); kick(); } });
  document.body.classList.add('app');
  try { appCfg = await APP.getConfig(); } catch (e) { appCfg = {}; }
  if (APP.windows) {
    const see = (l) => { wins.set(l || []); mats.windows(); }; APP.onWindows(see); APP.onPics((o) => wins.pics(o)); APP.windows().then((x) => { see(x?.list); if (x?.pics) wins.pics(x.pics); }).catch(() => {});
    const loud = (v) => { if (v && v.v >= 0) { radio.set({ v: v.v, m: v.m }); if (view === 'radio') bar2(); } }; APP.onVolume(loud); APP.volume().then(loud).catch(() => {}); APP.onCheckup((x) => { report = x; tag.set(x); if (view === 'tag') bar2(); }); APP.checkup().then((x) => { if (x?.rows) { report = x; tag.set(x); } }).catch(() => {});
    const ship = (u) => { if (!u) return; update = u; againLabel(); if (parcel.set(u) && u.next) toast('A new Muri has arrived', 'It’s on the stool by the bench.'); if (view === 'parcel') bar2(); }; APP.onUpdate(ship); APP.updates().then(ship).catch(() => {});
  }
  APP.onToolLines?.((l) => { const n = SUG.fromTools(l); if (n) { refresh(true); toast(n === 1 ? 'A letter from your AI tools' : n + ' letters from your AI tools', 'It’s in the inbox.'); } }); briefNow();
  APP.onShow(() => { kick(); if (store.live) refresh(); });
  APP.onDownload((f) => {
    if (!(store.live && appCfg.hasIngestKey)) addLocalItem({ id: 'loc-' + f.id, source: 'file', sender: 'Downloads', title: f.name, body: f.size, url: f.path, kind: 'read', mode: f.mode || 'ops', priority: 1 });
    toast('New in Downloads', f.name); setTimeout(() => refresh(true), appCfg.hasIngestKey && store.live ? 2500 : 0);
  });
  APP.onPalette(() => openPalette());
  APP.onToast((d) => toast(d.t, d.s));
  APP.onCmd((d) => {
    if (d.cmd === 'act' && Array.isArray(d.act)) act(d.act); else if (d.cmd === 'thought') saveThought(String(d.text || '')); else if (d.cmd === 'note') openPalette('note'); else if (d.cmd === 'toast') toast(d.t, d.s);
    else if (d.cmd === 'desktop') openDesktop({ select: d.select, rename: d.rename });
    else if (d.cmd === 'refresh') { refresh(true); kick(); }
    else if (d.cmd === 'settings') openSettings(d.tab);
  });
  APP.hello?.();
  if (cfg().api) APP.setIngest({ api: cfg().api.replace('bench-api', 'bench-ingest') });
}
