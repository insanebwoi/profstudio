// Packs a kit folder into its own profcon-30-design-kit.zip: node zip-kit.mjs web/kit
// The site's build runs this on public/kit, so the big ZIP is never in git.
import fs from 'fs';
import path from 'path';
import { deflateRawSync } from 'zlib';
const dir = process.argv[2], NAME = 'profcon-30-design-kit.zip';
const table = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const list = (d, at = '') => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? list(path.join(d, e.name), `${at}${e.name}/`) : e.name === NAME || e.name === '.DS_Store' ? [] : [at + e.name]));
const now = new Date(), time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
const parts = [], index = []; let at = 0;
for (const f of list(dir)) {
  const raw = fs.readFileSync(path.join(dir, f)), small = deflateRawSync(raw, { level: 9 }), name = Buffer.from(f);
  const h = Buffer.alloc(26); h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(8, 4); h.writeUInt16LE(time, 6); h.writeUInt16LE(date, 8); h.writeUInt32LE(crc(raw), 10); h.writeUInt32LE(small.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(name.length, 22);
  parts.push(Buffer.from('PK\x03\x04', 'latin1'), h, name, small);
  const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10);
  index.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h, tail.subarray(0, 14), name); at += 30 + name.length + small.length;
}
const dirs = Buffer.concat(index), n = index.length / 4, end = Buffer.alloc(22);
end.write('PK\x05\x06', 0, 'latin1'); end.writeUInt16LE(n, 8); end.writeUInt16LE(n, 10); end.writeUInt32LE(dirs.length, 12); end.writeUInt32LE(at, 16);
fs.writeFileSync(path.join(dir, NAME), Buffer.concat([...parts, dirs, end])); console.log(`${NAME}: ${n} files, ${((at + dirs.length) / 1048576).toFixed(1)} MB`);
