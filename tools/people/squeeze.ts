/**
 * Makes the finished people files a third of their size: poses as differences from frame to frame, then gzip.
 *
 *   bun tools/people/squeeze.ts <folder with people.json> [--out folder]     without --out the files are replaced
 *
 * Layout inside the gzip: the meshes exactly as in personLayout(), then the root and the rotations. Those are written channel after channel
 * (one number over all frames); every number is the difference to the frame before, zigzag coded, first all low bytes and then all high bytes.
 * Rotations lose their last two bits, 0.01 degrees. src/world/people-assets.ts undoes it in `unsqueeze`.
 */
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { ROSTER } from './roster.ts';
import { personLayout, unsqueeze, unpackQuat } from '../../src/world/people-assets.ts';

const [dir] = process.argv.slice(2) as [string], out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1]! : dir; if (!dir) throw new Error('which folder?');
const m = JSON.parse(readFileSync(join(dir, 'people.json'), 'utf8')), nodes = m.boneNames.length + 1, frames = m.clips.reduce((a: number, c: { frames: number }) => a + c.frames, 0) as number;
mkdirSync(out, { recursive: true }); if (out !== dir) for (const f of readdirSync(dir)) if (!f.endsWith('.bin')) copyFileSync(join(dir, f), join(out, f));

function planes(src: Uint16Array, channels: number): Uint8Array {
  const n = channels * frames, to = new Uint8Array(n * 2); let k = 0;
  for (let c = 0; c < channels; c++) { let last = 0; for (let f = 0; f < frames; f++, k++) { const v = src[f * channels + c]!, d = ((v - last) << 16) >> 16, z = ((d << 1) ^ (d >> 31)) & 65535; last = v; to[k] = z & 255; to[n + k] = z >> 8; } }
  return to;
}

let before = 0, after = 0, worst = 0;
for (const p of m.people) {
  p.tags = ROSTER.find((r) => r.id === p.id)?.tags ?? p.tags; // whoever was not built again may be described better by now
  if (p.like && p.moves) continue; // has no file
  const raw = readFileSync(join(dir, p.bin)); before += raw.length; if (raw[0] === 0x1f && raw[1] === 0x8b) { console.log(`${p.id}: is squeezed already`); after += raw.length; if (out !== dir) writeFileSync(join(out, p.bin), raw); continue; }
  const L = personLayout(p.lods, frames, nodes), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer; if (buf.byteLength !== L.size) throw new Error(`${p.bin}: ${buf.byteLength} bytes, expected ${L.size}`);
  const root = new Uint16Array(buf, L.root, frames * 3), rot = new Uint16Array(buf, L.rotations, frames * nodes * 3), short = Uint16Array.from(rot, (v) => { const top = v & 32768, r = Math.min(32764, ((v & 32767) + 2) & ~3); return top | r; });
  const body = Buffer.concat([new Uint8Array(buf, 0, L.root), planes(root, 3), planes(short, nodes * 3)]), z = gzipSync(body, { level: 9 }); after += z.length;
  // read it back the way the page does and compare
  const back = unsqueeze(body.buffer.slice(body.byteOffset, body.byteOffset + body.length) as ArrayBuffer, L, frames, nodes), r2 = new Uint16Array(back, L.rotations, rot.length), a = new Float64Array(4), b = new Float64Array(4);
  for (let i = 0; i < L.root + frames * 6; i++) if (new Uint8Array(back)[i] !== raw[i]) throw new Error(`${p.bin}: byte ${i} came back different`); else if (i > 4096) break;
  for (let i = 0; i < rot.length; i += 3) { unpackQuat(rot, i, a); unpackQuat(r2, i, b); const d = Math.abs(a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]! + a[3]! * b[3]!); worst = Math.max(worst, (2 * Math.acos(Math.min(1, d)) * 180) / Math.PI); }
  writeFileSync(join(out, p.bin), z);
}
console.log(`${m.people.length} people: ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB, greatest change of a bone ${worst.toFixed(4)} degrees`);
