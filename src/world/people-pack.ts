/**
 * People's files at half their size, for a finished build only: tools/build.ts packs them, people-assets.ts opens them. The finest shape is a file of its own, which comes after the first picture.
 *
 * Every number is written as the difference to what one would expect in its place, and first all low bytes, then all high bytes of a kind, which gzip then finds easy. Expected is
 *   for a corner of a triangle   the next corner that nobody has used yet: nearly always right
 *   for a place, a direction or a point of the picture   that of a neighbour in the first triangle that uses it
 *   for a turn   that it goes on as between the two before, or stays
 * Places are kept to a tenth of a millimetre, points of the picture to a sixteenth of a pixel. Of the turns of a bone in a clip only every second to eighth frame is kept, as few as leave
 * everything that hangs on it within two millimetres of where it was (tools/lib/person.ts): a smooth curve goes through them.
 */
import { unpackQuat } from './people-assets.ts';

export const DENSE = 0x33504f54;

export interface Shape { vertices: number; indices: number }
/** Where the clips lie: first frame, how many, and whether the first follows the last. */ export interface Moves { frames: number; nodes: number; clips: readonly { at: number; n: number; loop: boolean }[] }
export interface Layout { meshes: { positions: number; normals: number; uvs: number; joints: number; weights: number; indices: number }[]; root: number; rotations: number; size: number }
/** Bits that are left out of places and points of the picture: up close, and further away. */ const LESS = [2, 3];
/** Frames from one that is kept to the next, the best first; from more than SMOOTH the last one tells more than the last two. */ const GAPS = [8, 6, 5, 4, 3, 2], SMOOTH = 4;

const zig = (e: number): number => { const s = (e << 16) >> 16; return ((s << 1) ^ (s >> 31)) & 65535; }, zag = (z: number): number => (z >>> 1) ^ -(z & 1);
/** For every corner a neighbour that comes before it in the list: of the first triangle that uses it, or else the one before. */
function neighbours(idx: Uint16Array, n: number): Int32Array {
  const by = new Int32Array(n); for (let v = 0; v < n; v++) by[v] = v - 1; const met = new Uint8Array(n);
  for (let t = 0; t + 2 < idx.length; t += 3) for (let c = 0; c < 3; c++) { const v = idx[t + c]!; if (met[v]) continue; met[v] = 1; const a = idx[t + ((c + 1) % 3)]!, b = idx[t + ((c + 2) % 3)]!, best = Math.max(a < v ? a : -1, b < v ? b : -1); if (best >= 0) by[v] = best; }
  return by;
}
const round = (v: number, less: number): number => Math.min((65535 >> less), (v + (1 << less >> 1)) >> less);

/** `body`: a file as people-assets.ts reads it, unpacked. `levels`: the shapes that go into this file. */
export function packPerson(body: ArrayBuffer, L: Layout, lods: readonly Shape[], levels: readonly number[], moves: (Moves & { /** Radians that each bone may be off. */ off: readonly number[]; /** Bits to leave out of the way of the root, along each axis. */ way: readonly number[] }) | null): Uint8Array {
  const out: Uint8Array[] = [new Uint8Array(Uint32Array.of(DENSE).buffer)], put = (l: ArrayLike<number>): void => { const n = l.length, o = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { o[i] = l[i]! & 255; o[i + n] = l[i]! >> 8; } out.push(o); };
  levels.forEach((k) => {
    const { vertices: n, indices } = lods[k]!, s = L.meshes[k]!, idx = new Uint16Array(body, s.indices, indices), by = neighbours(idx, n), less = LESS[Math.min(k, 1)]!; let next = 0; put(Array.from(idx, (i) => { const d = zig(next - i); if (i >= next) next = i + 1; return d; }));
    const near = (a: ArrayLike<number>, channels: number, less: number): number[] => { const o: number[] = [], at = (i: number): number => (less ? round(a[i]!, less) : a[i]!); for (let c = 0; c < channels; c++) for (let v = 0; v < n; v++) { const b = by[v]!; o.push(zig(at(v * channels + c) - (b < 0 ? 0 : at(b * channels + c)))); } return o; };
    put(near(new Uint16Array(body, s.positions, n * 3), 3, less)); put(near(new Uint16Array(body, s.uvs, n * 2), 2, less)); out.push(Uint8Array.from(near(new Int8Array(body, s.normals, n * 3), 3, 0), (z) => zag(z) & 255), new Uint8Array(body, s.joints, n * 4), new Uint8Array(body, s.weights, n * 4));
  });
  if (!moves) return whole(out); const { frames, nodes, clips } = moves, root = new Uint16Array(body, L.root, frames * 3), rot = new Uint16Array(body, L.rotations, frames * nodes * 3), far: number[] = [], turns: number[] = [], flags: number[] = [], gaps = new Uint8Array(nodes * clips.length);
  for (let c = 0; c < 3; c++) { let v = 0; for (let f = 0; f < frames; f++) { const r = round(root[f * 3 + c]!, moves.way[c]!); far.push(zig(r - v)); v = r; } }
  const less = Uint8Array.from(moves.off, (o) => [7, 6, 5, 4].find((b) => 0.0024 * 2 ** (b - 4) < o) ?? 3); // (a turn without 4 bits is off by up to 0.0024 radians, and twice as much with every bit more)
  const q = new Float64Array(4), true_ = new Float64Array(frames * 4), test = new Float32Array(frames * 4), K = new Float64Array(frames * 4), w = new Uint16Array(3); let was = 0;
  for (let n = 0; n < nodes; n++) {
    const alike = Math.cos(moves.off[n]! / 2), drop = less[n]!; for (let f = 0; f < frames; f++) { unpackQuat(rot, (f * nodes + n) * 3, q); true_.set(q, f * 4); }
    clips.forEach(({ at, n: long, loop }, c) => {
      const kept = (gap: number): number => { const many = Math.ceil(long / gap); for (let i = 0; i < many; i++) { const o = ((at + i * gap) * nodes + n) * 3; for (let j = 0; j < 3; j++) w[j] = Math.min(32767, round(rot[o + j]! & 32767, drop) << drop) | (rot[o + j]! & 32768); unpackQuat(w, 0, q); K.set(q, i * 4); } curve(K, many, gap, long, loop, test, 0, 4); return many; };
      const gap = GAPS.find((g) => { if (long < g * 3) return false; kept(g); for (let f = 0; f < long; f++) { const o = f * 4, a = (at + f) * 4; if (Math.abs(true_[a]! * test[o]! + true_[a + 1]! * test[o + 1]! + true_[a + 2]! * test[o + 2]! + true_[a + 3]! * test[o + 3]!) < alike) return false; } return true; }) ?? 1, many = Math.ceil(long / gap); gaps[n * clips.length + c] = gap;
      const word = (i: number, j: number): number => rot[((at + i * gap) * nodes + n) * 3 + j]!, big = (i: number): number => (word(i, 0) >> 15) | ((word(i, 1) >> 15) << 1); for (let i = 0; i < many; i++) { flags.push(big(i) ^ was); was = big(i); }
      for (let j = 0; j < 3; j++) { let a = 0, b = 0; for (let i = 0; i < many; i++) { const v = round(word(i, j) & 32767, drop), anew = !i || big(i) !== big(i - 1); turns.push(zig(v - (anew || gap > SMOOTH ? a : 2 * a - b))); b = anew ? v : a; a = v; } }
    });
  }
  out.push(Uint8Array.from(moves.way), less); put(far); out.push(gaps, Uint8Array.from(flags)); put(turns); return whole(out);
}
const whole = (parts: readonly Uint8Array[]): Uint8Array => { const all = new Uint8Array(parts.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of parts) { all.set(b, at); at += b.length; } return all; };
/** The turns of a bone in `frames` frames from the `n` that were kept, one every `gap` frames: on a smooth curve through the four next to each place. In a clip that begins anew the first follows the last. Turns the kept ones to the same side on the way. */
function curve(K: Float64Array, n: number, gap: number, frames: number, loop: boolean, out: Float32Array, o: number, step: number): void {
  const dot = (a: number, b: number): number => K[a]! * K[b]! + K[a + 1]! * K[b + 1]! + K[a + 2]! * K[b + 2]! + K[a + 3]! * K[b + 3]!; for (let i = 4; i < n * 4; i += 4) if (dot(i, i - 4) < 0) for (let j = i; j < i + 4; j++) K[j] = -K[j]!;
  if (gap === 1) { for (let i = 0; i < n * 4; i += 4, o += step) for (let j = 0; j < 4; j++) out[o + j] = K[i + j]!; return; }
  const back = loop && dot(0, n * 4 - 4) < 0 ? -1 : 1, v = [0, 0, 0, 0];
  for (let i = 0, f = 0; i < n; i++) {
    const long = loop && i === n - 1 ? frames - i * gap : gap, a = (i ? i - 1 : loop ? n - 1 : 0) * 4, b = i * 4, c = (i + 1 < n ? i + 1 : loop ? i + 1 - n : n - 1) * 4, d = (i + 2 < n ? i + 2 : loop ? i + 2 - n : n - 1) * 4, sa = i ? 1 : back, sc = i + 1 < n ? 1 : back, sd = i + 2 < n ? 1 : back;
    for (let k = 0; k < long && f < frames; k++, f++, o += step) {
      const t = k / long, t2 = t * t, t3 = t2 * t; let l = 0; for (let j = 0; j < 4; j++) { const A = K[a + j]! * sa, B = K[b + j]!, C = K[c + j]! * sc, D = K[d + j]! * sd, x = B + 0.5 * ((C - A) * t + (2 * A - 5 * B + 4 * C - D) * t2 + (3 * B - A - 3 * C + D) * t3); v[j] = x; l += x * x; }
      l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) out[o + j] = v[j]! * l;
    }
  }
}

/** Shapes and ways in the layout of `personLayout`, as far as they are in this file, and the turns of every bone in every frame, xyzw. */
export function openPerson(file: ArrayBuffer, L: Layout, lods: readonly Shape[], levels: readonly number[], moves: Moves | null): { body: ArrayBuffer; turns: Float32Array | null } {
  const src = new Uint8Array(file), out = new ArrayBuffer(L.rotations); let at = 4; const plane = (n: number): ((i: number) => number) => { const o = at; at += n * 2; return (i) => src[o + i]! | (src[o + n + i]! << 8); }, copy = (to: number, n: number): void => { new Uint8Array(out, to, n).set(src.subarray(at, at + n)); at += n; };
  levels.forEach((k) => {
    const { vertices: n, indices } = lods[k]!, s = L.meshes[k]!, idx = new Uint16Array(out, s.indices, indices), corner = plane(indices), less = LESS[Math.min(k, 1)]!; let next = 0; for (let i = 0; i < indices; i++) { const v = (next - zag(corner(i))) & 65535; idx[i] = v; if (v >= next) next = v + 1; }
    const by = neighbours(idx, n), near = (to: Uint16Array, channels: number): void => { const from = plane(n * channels), was = new Int32Array(n); for (let c = 0, i = 0; c < channels; c++) for (let v = 0; v < n; v++, i++) { const b = by[v]!, q = (b < 0 ? 0 : was[b]!) + zag(from(i)); was[v] = q; to[v * channels + c] = Math.min(65535, q << less); } };
    near(new Uint16Array(out, s.positions, n * 3), 3); near(new Uint16Array(out, s.uvs, n * 2), 2);
    const N = new Int8Array(out, s.normals, n * 3); for (let c = 0; c < 3; c++) for (let v = 0; v < n; v++) { const b = by[v]!; N[v * 3 + c] = (b < 0 ? 0 : N[b * 3 + c]!) + src[at++]!; } copy(s.joints, n * 4); copy(s.weights, n * 4);
  });
  if (!moves) return { body: out, turns: null }; const { frames, nodes, clips } = moves, root = new Uint16Array(out, L.root, frames * 3), way = src.subarray(at, (at += 3)), less = src.subarray(at, (at += nodes)), far = plane(frames * 3); for (let c = 0, i = 0; c < 3; c++) { let v = 0; for (let f = 0; f < frames; f++, i++) { v = (v + zag(far(i))) & 65535; root[f * 3 + c] = Math.min(65535, v << way[c]!); } }
  const gaps = src.subarray(at, (at += nodes * clips.length)); let kept = 0; gaps.forEach((g, i) => { kept += Math.ceil(clips[i % clips.length]!.n / g); }); const flags = src.subarray(at, (at += kept)), turn = plane(kept * 3), turns = new Float32Array(frames * nodes * 4), K = new Float64Array(frames * 4), w = new Uint16Array(frames * 3), q = new Float64Array(4); let big = 0, from = 0;
  for (let n = 0; n < nodes; n++) for (let c = 0; c < clips.length; c++) {
    const { at: first, n: long, loop } = clips[c]!, gap = gaps[n * clips.length + c]!, many = Math.ceil(long / gap);
    for (let j = 0; j < 3; j++) { let a = 0, b = 0; for (let i = 0; i < many; i++) { const anew = !i || flags[from + i]! > 0, v = (anew || gap > SMOOTH ? a : 2 * a - b) + zag(turn(from * 3 + j * many + i)); b = anew ? v : a; a = v; w[i * 3 + j] = Math.min(32767, v << less[n]!); } }
    for (let i = 0; i < many; i++) { big ^= flags[from + i]!; w[i * 3] = w[i * 3]! | ((big & 1) << 15); w[i * 3 + 1] = w[i * 3 + 1]! | ((big >> 1) << 15); unpackQuat(w, i * 3, q); K.set(q, i * 4); }
    from += many; curve(K, many, gap, long, loop, turns, (first * nodes + n) * 4, nodes * 4);
  }
  return { body: out, turns };
}
