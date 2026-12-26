/** People's files for a finished build: packed more tightly (src/world/people-pack.ts), and opened again to see that nothing has moved. */
import { gunzipSync, gzipSync } from 'node:zlib';
import { personLayout, unpackQuat, unsqueeze, type PeopleManifest } from '../../src/world/people-assets.ts';
import { DENSE, openPerson, packPerson } from '../../src/world/people-pack.ts';

/** By the name of the file. Throws when something comes back different by more than people-pack.ts promises. */
export function densePeople(m: PeopleManifest, read: (bin: string) => Uint8Array): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>(), all = m.clips.reduce((n, c) => n + c.frames, 0), nodes = m.boneNames.length + 1; const begin: number[] = []; m.clips.reduce((n, c) => { begin.push(n); return n + c.frames; }, 0);
  for (const p of m.people) {
    if ((p.like && p.moves) || out.has(p.bin)) continue; const frames = p.moves ? 0 : all, starts = new Set(p.moves ? [] : begin), L = personLayout(p.lods, frames, nodes), own = (b: Uint8Array): ArrayBuffer => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
    const raw = own(gunzipSync(read(p.bin))); if (new DataView(raw).getUint32(0, true) === DENSE) throw new Error(`${p.bin} is packed already`); const body = unsqueeze(raw, L, frames, nodes), dense = packPerson(body, L, p.lods, frames, nodes, starts), back = openPerson(own(dense), L, p.lods, frames, nodes, starts);
    const off = (from: number, n: number, most: number, what: string): void => { const a = new Uint16Array(body, from, n), b = new Uint16Array(back, from, n); for (let i = 0; i < n; i++) if (Math.abs(a[i]! - b[i]!) > most) throw new Error(`${p.bin}: ${what} ${i} was ${a[i]}, is ${b[i]}`); }, same = (from: number, n: number, what: string): void => { if (Buffer.compare(Buffer.from(body, from, n), Buffer.from(back, from, n))) throw new Error(`${p.bin}: ${what} came back different`); };
    p.lods.forEach((l, k) => { const s = L.meshes[k]!; off(s.positions, l.vertices * 3, 7, 'place'); off(s.uvs, l.vertices * 2, 7, 'point of the picture'); same(s.normals, l.vertices * 3, 'directions'); same(s.joints, l.vertices * 4, 'joints'); same(s.weights, l.vertices * 4, 'weights'); same(s.indices, l.indices * 2, 'triangles'); }); same(L.root, frames * 6, 'way');
    const A = new Uint16Array(body, L.rotations, frames * nodes * 3), B = new Uint16Array(back, L.rotations, frames * nodes * 3), a = new Float64Array(4), b = new Float64Array(4); for (let i = 0; i < A.length; i += 3) { unpackQuat(A, i, a); unpackQuat(B, i, b); const d = Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!, a[3]! - b[3]!); if (d > 1e-3) throw new Error(`${p.bin}: turn ${i / 3} is off by ${((d * 360) / Math.PI).toFixed(2)} degrees`); }
    out.set(p.bin, new Uint8Array(gzipSync(dense, { level: 9 })));
  }
  return out;
}
