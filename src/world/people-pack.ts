/**
 * People's files a quarter smaller, for a finished build only: tools/build.ts packs them, people-assets.ts opens them. What comes out has the layout of `personLayout` again.
 *
 * Every number is written as the difference to what one would expect in its place, and first all low bytes, then all high bytes of a kind, which gzip then finds easy. Expected is
 *   for a corner of a triangle   the next corner that nobody has used yet: nearly always right
 *   for a place, a direction or a point of the picture   that of a neighbour in the first triangle that uses it
 *   for a turn   that it goes on as between the two frames before
 * Places are kept to a tenth of a millimetre, points of the picture to a sixteenth of a pixel, turns to 0.02 degrees.
 */
export const DENSE = 0x32504f54;

export interface Shape { vertices: number; indices: number }
export interface Layout { meshes: { positions: number; normals: number; uvs: number; joints: number; weights: number; indices: number }[]; root: number; rotations: number; size: number }
/** Bits that are left out of places and points of the picture: up close, and further away. */ const LESS = [2, 3], TURN = 3;

const zig = (e: number): number => { const s = (e << 16) >> 16; return ((s << 1) ^ (s >> 31)) & 65535; }, zag = (z: number): number => (z >>> 1) ^ -(z & 1);
/** For every corner a neighbour that comes before it in the list: of the first triangle that uses it, or else the one before. */
function neighbours(idx: Uint16Array, n: number): Int32Array {
  const by = new Int32Array(n); for (let v = 0; v < n; v++) by[v] = v - 1; const met = new Uint8Array(n);
  for (let t = 0; t + 2 < idx.length; t += 3) for (let c = 0; c < 3; c++) { const v = idx[t + c]!; if (met[v]) continue; met[v] = 1; const a = idx[t + ((c + 1) % 3)]!, b = idx[t + ((c + 2) % 3)]!, best = Math.max(a < v ? a : -1, b < v ? b : -1); if (best >= 0) by[v] = best; }
  return by;
}
const round = (v: number, less: number): number => Math.min((65535 >> less), (v + (1 << less >> 1)) >> less);

/** `body`: a file as people-assets.ts reads it, unpacked. `starts`: the frames with which clips begin. */
export function packPerson(body: ArrayBuffer, L: Layout, lods: readonly Shape[], frames: number, nodes: number, starts: ReadonlySet<number>): Uint8Array {
  const out: Uint8Array[] = [new Uint8Array(Uint32Array.of(DENSE).buffer)], put = (l: ArrayLike<number>): void => { const n = l.length, o = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { o[i] = l[i]! & 255; o[i + n] = l[i]! >> 8; } out.push(o); };
  lods.forEach(({ vertices: n, indices }, k) => {
    const s = L.meshes[k]!, idx = new Uint16Array(body, s.indices, indices), by = neighbours(idx, n), less = LESS[Math.min(k, 1)]!; let next = 0; put(Array.from(idx, (i) => { const d = zig(next - i); if (i >= next) next = i + 1; return d; }));
    const near = (a: ArrayLike<number>, channels: number, less: number): number[] => { const o: number[] = [], at = (i: number): number => (less ? round(a[i]!, less) : a[i]!); for (let c = 0; c < channels; c++) for (let v = 0; v < n; v++) { const b = by[v]!; o.push(zig(at(v * channels + c) - (b < 0 ? 0 : at(b * channels + c)))); } return o; };
    put(near(new Uint16Array(body, s.positions, n * 3), 3, less)); put(near(new Uint16Array(body, s.uvs, n * 2), 2, less)); out.push(Uint8Array.from(near(new Int8Array(body, s.normals, n * 3), 3, 0), (z) => zag(z) & 255), new Uint8Array(body, s.joints, n * 4), new Uint8Array(body, s.weights, n * 4));
  });
  const root = new Uint16Array(body, L.root, frames * 3), rot = new Uint16Array(body, L.rotations, frames * nodes * 3), far: number[] = [], turns: number[] = [], flags = new Uint8Array(frames * nodes);
  for (let c = 0; c < 3; c++) for (let f = 0; f < frames; f++) far.push(zig(root[f * 3 + c]! - (f ? root[f * 3 - 3 + c]! : 0)));
  for (let n = 0; n < nodes; n++) {
    const big = (f: number): number => (rot[(f * nodes + n) * 3]! >> 15) | ((rot[(f * nodes + n) * 3 + 1]! >> 15) << 1); for (let f = 0; f < frames; f++) flags[n * frames + f] = big(f) ^ (f ? big(f - 1) : 0);
    for (let c = 0; c < 3; c++) { let a = 0, b = 0; for (let f = 0; f < frames; f++) { const v = Math.min(32767 >> TURN, ((rot[(f * nodes + n) * 3 + c]! & 32767) + (1 << TURN >> 1)) >> TURN), anew = starts.has(f) || (f > 0 && big(f) !== big(f - 1)); turns.push(zig(v - (anew ? a : 2 * a - b))); b = anew ? v : a; a = v; } }
  }
  put(far); out.push(flags); put(turns); const all = new Uint8Array(out.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of out) { all.set(b, at); at += b.length; } return all;
}

export function openPerson(file: ArrayBuffer, L: Layout, lods: readonly Shape[], frames: number, nodes: number, starts: ReadonlySet<number>): ArrayBuffer {
  const src = new Uint8Array(file), out = new ArrayBuffer(L.size); let at = 4; const plane = (n: number): ((i: number) => number) => { const o = at; at += n * 2; return (i) => src[o + i]! | (src[o + n + i]! << 8); }, copy = (to: number, n: number): void => { new Uint8Array(out, to, n).set(src.subarray(at, at + n)); at += n; };
  lods.forEach(({ vertices: n, indices }, k) => {
    const s = L.meshes[k]!, idx = new Uint16Array(out, s.indices, indices), corner = plane(indices), less = LESS[Math.min(k, 1)]!; let next = 0; for (let i = 0; i < indices; i++) { const v = (next - zag(corner(i))) & 65535; idx[i] = v; if (v >= next) next = v + 1; }
    const by = neighbours(idx, n), near = (to: Uint16Array, channels: number): void => { const from = plane(n * channels), was = new Int32Array(n); for (let c = 0, i = 0; c < channels; c++) for (let v = 0; v < n; v++, i++) { const b = by[v]!, q = (b < 0 ? 0 : was[b]!) + zag(from(i)); was[v] = q; to[v * channels + c] = Math.min(65535, q << less); } };
    near(new Uint16Array(out, s.positions, n * 3), 3); near(new Uint16Array(out, s.uvs, n * 2), 2);
    const N = new Int8Array(out, s.normals, n * 3); for (let c = 0; c < 3; c++) for (let v = 0; v < n; v++) { const b = by[v]!; N[v * 3 + c] = (b < 0 ? 0 : N[b * 3 + c]!) + src[at++]!; } copy(s.joints, n * 4); copy(s.weights, n * 4);
  });
  if (!frames) return out; const root = new Uint16Array(out, L.root, frames * 3), rot = new Uint16Array(out, L.rotations, frames * nodes * 3), far = plane(frames * 3); for (let c = 0, i = 0; c < 3; c++) { let v = 0; for (let f = 0; f < frames; f++, i++) root[f * 3 + c] = v = (v + zag(far(i))) & 65535; }
  const flags = src.subarray(at, (at += frames * nodes)), turn = plane(frames * nodes * 3); let i = 0; const clip = new Uint8Array(frames); for (const f of starts) clip[f] = 1;
  for (let n = 0; n < nodes; n++) for (let c = 0; c < 3; c++) {
    let a = 0, b = 0, big = 0; const own = flags.subarray(n * frames, (n + 1) * frames);
    for (let f = 0, o = n * 3 + c; f < frames; f++, i++, o += nodes * 3) { const flip = own[f]!, anew = clip[f] || (f > 0 && flip); big ^= flip; const v = (anew ? a : 2 * a - b) + zag(turn(i)); b = anew ? v : a; a = v; rot[o] = Math.min(32767, v << TURN) | (c < 2 ? ((big >> c) & 1) << 15 : 0); }
  }
  return out;
}
