// Runs after the diagram app's own script. The diagram app stays whole: this only opens the right project, tells the room what was
// saved, brings 3D's libraries from this device, and lets its AI use the room's when you haven't added your own key.
(() => {
  const M = window.__muri; if (!M) return; let ai = false, started = false, booted = null; const nap = (ms) => new Promise((r) => setTimeout(r, ms));
  const open = Home.open.bind(Home), show = Home.show.bind(Home), create = Home.create.bind(Home);
  Home.open = async (id) => { if (!started) return; await open(id); if (Store.graph) M.say('opened', { pid: Store.graph.project.id, name: Store.graph.project.name }); };
  Home.show = async () => { if (!started) return; await show(); M.say('home'); }; Home.create = async (...a) => (started ? create(...a) : undefined);
  /* AI: your own Gemini key if the diagram app has one unlocked, otherwise the room's */
  const G = GeminiAdapter.prototype, gen = G.generate, str = G.stream, mine = () => !!Security.getGeminiKey();
  Object.defineProperty(G, 'ready', { configurable: true, get: () => ai || mine() });
  const ask = (o, onText) => new Promise((res, rej) => { const stop = () => rej(Object.assign(new Error('Stopped'), { code: 'ABORT' })); if (o.signal?.aborted) return stop(); o.signal?.addEventListener('abort', stop); M.rpc('ai', { prompt: o.prompt, system: o.system || '', json: !!o.json, history: (o.history || []).slice(-6).map((h) => ({ role: h.role, text: h.text })) }, (t) => { if (!o.signal?.aborted) onText?.(t); }).then((t) => { onText?.(t); res(t); }, rej); });
  G.generate = function (o) { return mine() || !ai ? gen.call(this, o) : ask(o); }; G.stream = function (o, cb) { return mine() || !ai ? str.call(this, o, cb) : ask(o, cb); };
  /* 3D without the internet */
  const load3d = View3D.load.bind(View3D); View3D.load = async function () { if (window.THREE && window.anime) return; try { for (const src of await M.rpc('lib')) { const s = document.createElement('script'); s.textContent = src; document.head.append(s); } } catch (e) { /* fall back to the web copy */ } if (!(window.THREE && window.anime)) return load3d(); };
  /* deleting a project here also takes its roll out of the crate */
  const del = DB.del.bind(DB); DB.del = async (id) => { await del(id); M.say('deleted', { pid: id }); };
  function push() { if (!Store.graph) return; const r = Store.record(), named = (r.versions || []).filter((v) => !v.auto).slice(-6); const slim = { id: r.id, name: r.name, updatedAt: r.updatedAt || Date.now(), graph: FB.clone(r.graph), versions: named, headVersionId: r.headVersionId, viewports: r.viewports }; let mm = ''; try { mm = FB.serialize(Store.graph).text; } catch (x) { /* odd graph */ } M.say('saved', { pid: r.id, name: r.name, blocks: r.graph.nodes.length, mermaid: mm, rec: JSON.stringify(slim).length < 400000 ? slim : { ...slim, versions: [] } }); }
  let st = 0; Store.on((e) => { if (e.kind !== 'saved' || !started) return; clearTimeout(st); st = setTimeout(push, 250); });

  async function seed(b) { // a blueprint from the room becomes a diagram; the newer copy wins, versions from both stay
    const pid = b.rec?.graph ? b.rec.id : 'bp-' + b.id, have = await DB.get(pid);
    if (b.rec?.graph && (!have || (b.rec.updatedAt || 0) > (have.updatedAt || 0) + 500)) { const v = new Map(); for (const x of [...(have?.versions || []), ...(b.rec.versions || [])]) if (x?.id) v.set(x.id, x); await DB.put({ ...b.rec, versions: [...v.values()].sort((p, q) => p.timestamp - q.timestamp) }); }
    else if (!have) { let g = FB.emptyGraph(b.title); if (b.mermaid) { try { const r = FB.parseMermaid(b.mermaid); if (r.graph) { r.graph.project = g.project; g = r.graph; } } catch (x) { /* keep it blank */ } } g.project = { createdAt: Date.now(), ...g.project, id: pid, name: b.title, updatedAt: b.at || Date.now() - 6e4 }; Canvas.ensurePositions(g); await DB.put({ id: pid, name: b.title, updatedAt: g.project.updatedAt, graph: g, versions: [], headVersionId: null, viewports: {} }); }
    return pid;
  }
  const paper = document.createElement('style'); function look(css) { paper.textContent = css || ''; if (!paper.isConnected) document.head.append(paper); }
  const tidy = document.createElement('style'); tidy.textContent = '.muri-tight .zoom-ctl{bottom:104px}*{scrollbar-width:thin;scrollbar-color:var(--sep-strong) transparent}'; document.head.append(tidy); // on a smaller sheet the zoom bar sits above the AI box, not under it
  new ResizeObserver(([e]) => e.target.classList.toggle('muri-tight', e.contentRect.width < 960)).observe(document.getElementById('stage'));
  const panel = (id, on) => { const e = document.getElementById(id), b = document.getElementById('btn-' + id); if (!e) return; e.classList.toggle('hidden', !on); b?.classList.toggle('on', on); };
  function fit() { try { Canvas.invalidateStageRect?.(); if (View3D.on) View3D.resize(); else if (Store.graph && UI.vp) requestAnimationFrame(() => Canvas.fit(false)); } catch (x) { /* nothing open */ } }
  async function start() {
    const m = await M.rpc('hello'); ai = m.ai; look(m.paper); while (!App.sideTab || !document.getElementById('home-new').onclick) await nap(20); await DB.open(); await Memory.adapter.open?.(); // so notes show straight after a restart
    panel('sidebar', m.panels > 0); panel('inspector', m.panels > 1); let first = null; for (const b of m.all) { try { const pid = await seed(b); if (b.id === m.open) first = pid; } catch (x) { FB.log('WARN', 'seed_failed', { err: String(x) }); } }
    started = true; if (first) await Home.open(first); else await Home.show(); M.say('ready');
  }
  M.on = async (m) => { if (m.type === 'fit') fit(); if (m.type === 'paper') look(m.css); if (m.type === 'ai') ai = m.on; if (m.type === 'open') { await booted; const pid = await seed(m.b); await Home.open(pid); } if (m.type === 'home') { await booted; await Home.show(); } if (m.type === 'push') push(); if (m.type === 'flush') { Store.persist.flush?.(); if (View3D.on) View3D.exit({ instant: true }); } };
  /* Esc belongs to the diagram app first; when it has nothing to close, it goes back to the desk */
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; const a = document.activeElement, home = !document.getElementById('home').classList.contains('hidden'); const busy = document.querySelector('dialog[open]') || Menu.el || (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) || (!home && (View3D.on || UI.editMode || UI.mode.kind !== 'live' || UI.sel.nodes.size || UI.sel.edges.size || UI.sel.group || UI.ctx || !document.getElementById('ai-sheet').classList.contains('hidden'))); if (!busy) setTimeout(() => M.say('esc'), 0); }, true);
  document.addEventListener('DOMContentLoaded', () => { booted = start().catch((x) => M.say('failed', { msg: String(x?.stack || x) })); });
})();
