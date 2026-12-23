// A small .zip reader, for updates and for looking inside .docx, .xlsx and .pptx files. No dependencies.
const zlib = require('zlib');

module.exports = function readZip(buf) {
  let e = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Not a zip file');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const out = new Map();
  for (let i = 0; i < n; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('This zip file is damaged');
    const method = buf.readUInt16LE(p + 10), packed = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), at = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl).replace(/\\/g, '/'); p += 46 + nl + xl + cl;
    if (name.endsWith('/')) continue;
    out.set(name, { size, read() {
      const s = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), d = buf.subarray(s, s + packed);
      const r = method === 0 ? Buffer.from(d) : method === 8 ? zlib.inflateRawSync(d, { maxOutputLength: Math.min(300e6, size + 1024) }) : null;
      if (!r || r.length !== size) throw new Error('Could not unpack ' + name); return r;
    } });
  }
  return out;
};
