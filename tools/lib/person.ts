/** People's files for a finished build: packed more tightly (src/world/people-pack.ts), the finest shape on its own, and opened again to see that nothing has moved. */
import { gunzipSync, gzipSync } from 'node:zlib';
import { FINE, FINEST, FIRST, movesOf, personLayout, unpackQuat, unsqueeze, type PeopleManifest, type PersonRecord } from '../../src/world/people-assets.ts';
import { DENSE, openPerson, packPerson } from '../../src/world/people-pack.ts';

/** How far off anything may be that hangs on a bone, metres; the root is kept to a tenth of that. */ const OFF = 0.002;
/** What every bone may be off, radians: the longer what hangs on it, the less. A palm's width of flesh lies around the last joint, and a head is 0.2 m high. */
function limits(m: PeopleManifest, p: PersonRecord): number[] {
  const at = (n: number): [number, number, number] => [p.bind[n * 7]!, p.bind[n * 7 + 1]!, p.bind[n * 7 + 2]!], far = m.parents.map(() => 0); m.parents.forEach((_, n) => { const a = at(n); for (let k = n; k >= 0; k = m.parents[k]!) { const b = at(k); far[k] = Math.max(far[k]!, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } });
  return far.map((d) => OFF / Math.max(0.2, d + 0.08));
}
/** By the name of the file. Throws when something comes back different by more than people-pack.ts promises. */
export function densePeople(m: PeopleManifest, read: (bin: string) => Uint8Array): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  for (const p of m.people) {
    if ((p.like && p.moves) || out.has(p.bin)) continue; const moves = movesOf(m, p), frames = moves?.frames ?? 0, nodes = m.boneNames.length + 1, L = personLayout(p.lods, frames, nodes), own = (b: Uint8Array): ArrayBuffer => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
    const raw = own(gunzipSync(read(p.bin))); if (new DataView(raw).getUint32(0, true) === DENSE) throw new Error(`${p.bin} is packed already`); const body = unsqueeze(raw, L, frames, nodes), off = limits(m, p), way = [0, 1, 2].map((k) => { let b = 0; while (b < 8 && (((p.rootMax[k]! - p.rootMin[k]!) / 65535) * 2 ** (b + 1)) / 2 < OFF / 10) b++; return b; });
    for (const levels of [FIRST, FINEST]) {
      const mine = levels === FIRST && moves ? { ...moves, off, way } : null, dense = packPerson(body, L, p.lods, levels, mine), { body: back, turns } = openPerson(own(dense), L, p.lods, levels, mine);
      const near = (from: number, n: number, most: number, what: string): void => { const a = new Uint16Array(body, from, n), b = new Uint16Array(back, from, n); for (let i = 0; i < n; i++) if (Math.abs(a[i]! - b[i]!) > most) throw new Error(`${p.bin}: ${what} ${i} was ${a[i]}, is ${b[i]}`); }, same = (from: number, n: number, what: string): void => { if (Buffer.compare(Buffer.from(body, from, n), Buffer.from(back, from, n))) throw new Error(`${p.bin}: ${what} came back different`); };
      for (const k of levels) { const l = p.lods[k]!, s = L.meshes[k]!; near(s.positions, l.vertices * 3, 7, 'place'); near(s.uvs, l.vertices * 2, 7, 'point of the picture'); same(s.normals, l.vertices * 3, 'directions'); same(s.joints, l.vertices * 4, 'joints'); same(s.weights, l.vertices * 4, 'weights'); same(s.indices, l.indices * 2, 'triangles'); }
      if (turns) { near(L.root, frames * 3, 2 ** Math.max(...way), 'way'); const A = new Uint16Array(body, L.rotations, frames * nodes * 3), a = new Float64Array(4); for (let i = 0; i < A.length; i += 3) { unpackQuat(A, i, a); const o = (i / 3) * 4, d = 2 * Math.acos(Math.min(1, Math.abs(a[0]! * turns[o]! + a[1]! * turns[o + 1]! + a[2]! * turns[o + 2]! + a[3]! * turns[o + 3]!))); if (!(d < off[(i / 3) % nodes]! + 1e-4)) throw new Error(`${p.bin}: turn ${i / 3} is off by ${((d * 180) / Math.PI).toFixed(2)} degrees`); } }
      out.set((levels === FIRST ? '' : FINE) + p.bin, new Uint8Array(gzipSync(dense, { level: 9 })));
    }
  }
  return out;
}
