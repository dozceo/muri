// Your books: PDF and EPUB files in one folder you chose. The room can list them and read them, and nothing else in there.
const path = require('path'); const fs = require('fs'); const { Readable } = require('stream');
const KIND = { '.pdf': 'application/pdf', '.epub': 'application/epub+zip' };
module.exports = function makeBooks({ cfg, save }) {
  const dir = () => { const d = cfg().booksDir; try { return d && path.isAbsolute(d) && fs.statSync(d).isDirectory() ? d : ''; } catch (e) { return ''; } };
  function list() { const root = dir(), out = []; if (!root) return { dir: '', books: [] }; const q = [['', 0]]; while (q.length && out.length < 600) { const [r, k] = q.shift(); let es = []; try { es = fs.readdirSync(path.join(root, r), { withFileTypes: true }); } catch (e) { continue; } for (const e of es) { if (e.name.startsWith('.') || e.isSymbolicLink()) continue; const p = r ? r + '/' + e.name : e.name; if (e.isDirectory()) { if (k < 4 && !/^older copies$/i.test(e.name)) q.push([p, k + 1]); continue; } if (!KIND[path.extname(e.name).toLowerCase()]) continue; try { const s = fs.statSync(path.join(root, p)); out.push({ p, size: s.size, m: Math.round(s.mtimeMs) }); } catch (x) { /* gone */ } } } return { dir: root, books: out }; }
  function serve(rel, range) { // whole, or the piece that was asked for
    const root = dir(), file = root && path.normalize(path.join(root, rel)), type = file && KIND[path.extname(file).toLowerCase()]; if (!file || !type || !file.startsWith(root + path.sep)) return new Response('Not found', { status: 404 }); let size; try { const s = fs.statSync(file); if (!s.isFile()) throw 0; size = s.size; } catch (e) { return new Response('Not found', { status: 404 }); }
    const m = /^bytes=(\d*)-(\d*)$/.exec(range || ''), head = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' }; let a = 0, b = size - 1; if (m && (m[1] || m[2])) { a = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])); b = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1; if (a > b || a >= size) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + size } }); head['Content-Range'] = `bytes ${a}-${b}/${size}`; }
    head['Content-Length'] = String(b - a + 1); return new Response(Readable.toWeb(fs.createReadStream(file, { start: a, end: b })), { status: m ? 206 : 200, headers: head });
  }
  function choose(d) { cfg().booksDir = d || ''; save(); return { ok: true, dir: d || '' }; }
  return { list, serve, choose, dir };
};
