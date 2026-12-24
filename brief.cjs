// One brief for every AI tool you use. Muri keeps WORK.md in a folder you choose; Claude, Cursor or any other tool can read it.
// They answer in WORK-UPDATES.md, one line each, and those lines come to your inbox as letters. Only text is read, nothing in it is run.
const path = require('path'); const fs = require('fs');
const MARK = '<!-- Written by Muri. It is written again when something changes, so edits here are lost. -->';
const HOW = `# Updates for Muri

If you are an AI tool: when you finish something, add one line at the end of this file. Use the project's name exactly as it is in WORK.md.

    - Project name | done: what you finished | next: the next step | due: 2026-12-30

Leave out the parts you don't have. The person reads each line in Muri and decides whether to keep it.

## Lines
`;
module.exports = function makeBrief({ cfg, save, send, data }) {
  const SEEN = path.join(data, 'tool-lines.json'); let seen = []; try { seen = JSON.parse(fs.readFileSync(SEEN, 'utf8')); } catch (e) { /* first time */ } let last = '', timer = null, at = 0;
  const dir = () => { const d = cfg().briefDir; try { return d && path.isAbsolute(d) && fs.statSync(d).isDirectory() ? d : ''; } catch (e) { return ''; } };
  function write(text) {
    const d = dir(); if (!d) return { ok: false, error: 'Choose a folder first' }; const f = path.join(d, 'WORK.md'), u = path.join(d, 'WORK-UPDATES.md'), body = MARK + '\n' + String(text).slice(0, 400000);
    try { if (body !== last) { let old = ''; try { old = fs.readFileSync(f, 'utf8'); } catch (e) { /* new */ } if (old && !old.startsWith(MARK)) return { ok: false, error: 'There is already a WORK.md there that Muri didn’t write' }; if (old !== body) { fs.writeFileSync(f + '.new', body); fs.renameSync(f + '.new', f); } last = body; } if (!fs.existsSync(u)) fs.writeFileSync(u, HOW); return { ok: true, file: f }; } catch (e) { return { ok: false, error: e.message }; }
  }
  function look() { const d = dir(); if (!d) return; try { const u = path.join(d, 'WORK-UPDATES.md'), s = fs.statSync(u); if (s.mtimeMs === at || s.size > 2e6) return; at = s.mtimeMs; const t = fs.readFileSync(u, 'utf8').split(/\r?\n/), lines = t.slice(t.findIndex((l) => /^## Lines/.test(l)) + 1).filter((l) => /^\s*[-*]\s+\S.*\|/.test(l)).map((l) => l.trim().slice(0, 700)), fresh = lines.filter((l) => !seen.includes(l)); if (!fresh.length) return; seen = [...seen, ...fresh].slice(-1500); fs.writeFileSync(SEEN, JSON.stringify(seen)); send('room:toolLines', fresh.slice(-40)); } catch (e) { /* not there yet */ } }
  function start() { clearInterval(timer); timer = setInterval(look, 20000); setTimeout(look, 4000); }
  function choose(d) { cfg().briefDir = d || ''; save(); last = ''; at = 0; return { ok: true, dir: d || '' }; }
  return { write, start, choose, dir };
};
