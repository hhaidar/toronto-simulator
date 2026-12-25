/**
 * Rooms as solid things: what tools/textures/interiors/build.ts `solid` writes and src/world/solids.ts reads. A corner has 16 bytes: its place in the box of the room
 * (3 × 16 bit), the thing it belongs to (0 = the house: walls, floor, ceiling and what is built in), its place in the tiles (2 × 16 bit), colour and share of daylight.
 * Things keep their shape; every shop decides by itself where they stand and which ones it has (src/world/furnish.ts). The file is packed with gzip and holds much less than that: every place once, foretold
 * from the triangle next to it, and colours a little coarser than the eye can tell. `decodeSolid` makes the corners out of it again.
 */
export const SOLID_STRIDE = 16, TILE_SHEET = 1024;
/** Place in the tiles of a corner that takes its colour from the picture of the room, and of one that has its own. */
export const FROM_PICTURE = 0, OWN_COLOUR = 1; // from the picture: the second number says in which copy of an open hall it is seen there, + 8 (0 = in the hall itself)
/** From where to where a thing goes: metres from the left wall, above the floor, behind the glass, least values first. */
export type ThingBox = readonly [number, number, number, number, number, number];
/** A piece of floor or wall near a thing: as it is with that thing (its shadow on it), or `bare`, as it is without it. One of the two shows. */
export interface Floor { of: number; bare: boolean }
export interface SolidLevel { vertices: ArrayBuffer; indices: Uint16Array; corners: number }
export interface SolidRoom { /** least place and size of the box, metres from the left wall, above the floor, behind the glass */ lo: [number, number, number]; size: [number, number, number]; tiles: number; /** number 0 = the house */ things: ThingBox[]; /** their numbers follow those of the things */ floors: Floor[]; levels: SolidLevel[] }


// The file, level by level: triangles in an order in which most of them share an edge with one that came shortly before. For such a one the file only says which edge, and by how much its third
// corner misses the place opposite (for the second half of a rectangle that is nothing). All numbers of one sort lie together, low and high bytes apart: that is what gzip likes.
const EDGES = 32, NEW = 255, OWN = 254, TILE = 253, /** no coarser than this, in metres: surfaces that cover each other are a millimetre apart */ FINE = 0.00055;
const zig = (s: number): number => ((s << 1) ^ (s >> 31)) & 0xffff, zag = (z: number): number => (z >>> 1) ^ -(z & 1), bitsOf = (size: number): number => Math.min(16, Math.max(8, Math.ceil(Math.log2(size / FINE))));
/** Steps of brightness, of both shares of colour, and of daylight. */
const LUM = 2, HUE = 4, SUN = 17;
interface Out { edge: number[]; what: number[]; thing: number[]; place: number[]; miss: number[][]; same: number[]; uv: number[]; tone: number[][] }
/** Height of the box that says in the file: this is no thing but a `Floor`. */
const FLOOR = -1000;
/** Both ways in one: what the packer and the unpacker have to remember alike. */
class Trail {
  readonly e = new Int32Array(EDGES * 3); n = 0;
  push(a: number, b: number, c: number): void { const o = (this.n++ % EDGES) * 3; this.e[o] = a; this.e[o + 1] = b; this.e[o + 2] = c; }
  /** Where the edge lies that came `back` edges ago. */ at(back: number): number { return ((this.n - 1 - back) % EDGES) * 3; }
}
export function encodeSolid(r: SolidRoom): Uint8Array {
  const parts: Uint8Array[] = [], counts: number[] = [], corners: number[] = [];
  const bytes = (l: number[]): void => { counts.push(l.length); parts.push(Uint8Array.from(l)); }, words = (l: number[]): void => { counts.push(l.length); parts.push(Uint8Array.from(l, (v) => v & 255), Uint8Array.from(l, (v) => v >> 8)); }, wide = r.size.map((s) => (1 << bitsOf(s)) - 1);
  for (const l of r.levels) {
    const v = new Uint16Array(l.vertices), b = new Uint8Array(l.vertices), nt = l.indices.length / 3, ids = new Map<number, number>(), of = new Int32Array(l.corners), P: number[][] = []; for (let i = 0; i < l.corners; i++) { const p = [0, 1, 2].map((k) => Math.round((v[i * 8 + k]! / 65535) * wide[k]!)), k = (p[0]! * 65536 + p[1]!) * 65536 + p[2]!; let n = ids.get(k); if (n === undefined) { ids.set(k, (n = P.length)); P.push(p); } of[i] = n; }
    const T = Array.from({ length: nt }, (_, t) => [0, 1, 2].map((c) => l.indices[t * 3 + c]!)), at = new Map<number, number[]>(), E = (a: number, c: number) => (a < c ? a * 65536 + c : c * 65536 + a), done = new Uint8Array(nt); T.forEach((q, t) => { for (let c = 0; c < 3; c++) { const k = E(of[q[c]!]!, of[q[(c + 1) % 3]!]!), g = at.get(k); if (g) g.push(t); else at.set(k, [t]); } });
    const o: Out = { edge: [], what: [], thing: [], place: [], miss: [[], [], []], same: [], uv: [], tone: [[], [], [], []] }, trail = new Trail(), num = new Int32Array(P.length).fill(-1); let high = 0, last = [0, 0, 0], thing = 0, tu = 0, tv = 0, tone = [0, 0, 0, 0]; const list: { key: string; tone: number[] | null }[][] = []; let made = 0;
    let next = 0; for (let k = 0; k < nt; k++) {
      let t = -1, back = 0, turn = 0; const reach = Math.min(EDGES, trail.n); for (; back < reach && t < 0; back++) { const e = trail.at(back), a = trail.e[e]!, c = trail.e[e + 1]!; for (const q of at.get(E(a, c)) ?? []) { if (done[q]) continue; const i = [0, 1, 2].find((i) => of[T[q]![i]!] === c && of[T[q]![(i + 1) % 3]!] === a); if (i !== undefined) { t = q; turn = i; break; } } } const hit = t >= 0; back--;
      if (!hit) { while (done[next]) next++; t = next; } done[t] = 1; const q = [0, 1, 2].map((i) => T[t]![(i + turn) % 3]!), g = q.map((i) => of[i]!) as [number, number, number], w = v[q[0]! * 8 + 4]!, kind = w === FROM_PICTURE ? v[q[0]! * 8 + 5]! : w === OWN_COLOUR ? OWN : TILE; o.edge.push(hit ? back : NEW); o.what.push(kind); const th = v[q[0]! * 8 + 3]!; o.thing.push(zig(((th - thing) << 24) >> 24)); /* round 256: that many numbers there are */ thing = th;
      for (let i = hit ? 2 : 0; i < 3; i++) { const p = g[i]!; if (num[p]! >= 0) { o.place.push(high - num[p]!); last = P[p]!; continue; } o.place.push(0); const e = hit ? trail.at(back) : 0, guess = hit ? [0, 1, 2].map((k) => Math.min(wide[k]!, Math.max(0, P[trail.e[e]!]![k]! + P[trail.e[e + 1]!]![k]! - P[trail.e[e + 2]!]![k]!))) : last; for (let k = 0; k < 3; k++) o.miss[k]!.push(zig(((P[p]![k]! - guess[k]!) << 16) >> 16)); num[p] = high++; list[p] = []; last = P[p]!; }
      q.forEach((c, i) => { const own = list[g[i]!]!, u = kind === TILE ? v[c * 8 + 4]! : 0, w = kind === TILE ? v[c * 8 + 5]! : 0, tn = kind === OWN || kind === TILE ? toned(b.subarray(c * 16 + 12, c * 16 + 16)) : null, key = `${kind},${th},${u},${w},${tn}`, n = own.findIndex((x) => x.key === key); if (n >= 0) { o.same.push(own.length - n); if (own[n]!.tone) tone = own[n]!.tone!; return; } o.same.push(0); own.push({ key, tone: tn }); made++; if (kind === TILE) { o.uv.push(zig(((u - tu) << 16) >> 16), zig(((w - tv) << 16) >> 16)); tu = u; tv = w; } if (tn) { tn.forEach((x, k) => o.tone[k]!.push(zig(((x - tone[k]!) << 24) >> 24))); tone = tn; } });
      trail.push(g[0], g[1], g[2]); trail.push(g[1], g[2], g[0]); trail.push(g[2], g[0], g[1]);
    }
    bytes(o.edge); bytes(o.what); bytes(o.thing); words(o.place); for (const m of o.miss) words(m); bytes(o.same); words(o.uv); for (const m of o.tone) bytes(m); corners.push(made);
  }
  if (r.things.length + r.floors.length > 256) throw new Error(`${r.things.length} things, ${r.floors.length} pieces of floor`); const head = new Float32Array([3, r.levels.length, r.tiles, r.things.length + r.floors.length, ...r.lo, ...r.size, ...r.levels.flatMap((l, i) => [corners[i]!, l.indices.length]), ...r.things.flat(), ...r.floors.flatMap((f) => [f.of, FLOOR, f.bare ? 1 : 0, f.of, FLOOR, 0])]), top = [new Uint8Array(head.buffer), new Uint8Array(new Uint32Array(counts).buffer)], all = new Uint8Array([...top, ...parts].reduce((a, p) => a + p.length, 0)); let at = 0; for (const p of [...top, ...parts]) { all.set(p, at); at += p.length; } return all;
}
const toned = (c: Uint8Array): number[] => { const [r, g, b, d] = c as unknown as [number, number, number, number]; return [Math.min(127, Math.round((r + 2 * g + b) / 4 / LUM)), Math.round((r - b) / HUE), Math.round((g - (r + b) / 2) / HUE), Math.round(d / SUN)]; };
export function decodeSolid(file: ArrayBuffer): SolidRoom {
  const top = new Float32Array(file, 0, 4), n = top[1]!, many = top[3]!, b = new Uint8Array(file); if (top[0] !== 3 || n < 1 || n > 2) throw new Error('not a room'); const f = new Float32Array(file, 0, 10 + 2 * n + 6 * many), levels: SolidLevel[] = [], things = Array.from({ length: many }, (_, i) => [...f.subarray(10 + 2 * n + 6 * i, 16 + 2 * n + 6 * i)] as unknown as ThingBox), size = [f[7]!, f[8]!, f[9]!] as [number, number, number], wide = size.map((s) => (1 << bitsOf(s)) - 1);
  const counts = new Uint32Array(file, f.length * 4, 13 * n); let part = 0, o = (f.length + counts.length) * 4; const bytes = (): Uint8Array => { const m = counts[part++]!, l = b.subarray(o, o + m); o += m; return l; }, words = (): Uint16Array => { const m = counts[part++]!, l = new Uint16Array(m); for (let i = 0; i < m; i++) l[i] = b[o + i]! | (b[o + m + i]! << 8); o += 2 * m; return l; };
  for (let k = 0; k < n; k++) {
    const corners = f[10 + 2 * k]!, count = f[11 + 2 * k]!, vertices = new ArrayBuffer(corners * SOLID_STRIDE), v = new Uint16Array(vertices), c8 = new Uint8ClampedArray(vertices), indices = new Uint16Array(count + (count & 1)), edge = bytes(), what = bytes(), things_ = bytes(), place = words(), miss = [words(), words(), words()] as const, same = bytes(), uv = words(), tones = [bytes(), bytes(), bytes(), bytes()] as const;
    const most = miss[0].length, P = [new Int32Array(most), new Int32Array(most), new Int32Array(most)] as const, newest = new Int32Array(most).fill(-1), before = new Int32Array(corners), tone = new Int16Array(corners * 4), now = [0, 0, 0, 0], trail = new Trail(), g = [0, 0, 0]; let high = 0, last = -1, thing = 0, tu = 0, tv = 0, a = 0, s = 0, u = 0, t4 = 0, made = 0;
    for (let t = 0; t < edge.length; t++) {
      const back = edge[t]!, hit = back !== NEW, e = hit ? trail.at(back) : 0, kind = what[t]!; thing = (thing + zag(things_[t]!)) & 255; if (hit) { g[0] = trail.e[e + 1]!; g[1] = trail.e[e]!; }
      for (let i = hit ? 2 : 0; i < 3; i++) { const d = place[a++]!; if (d) { last = g[i] = high - d; continue; } for (let k = 0; k < 3; k++) { const q = P[k]!, guess = hit ? Math.min(wide[k]!, Math.max(0, q[trail.e[e]!]! + q[trail.e[e + 1]!]! - q[trail.e[e + 2]!]!)) : last < 0 ? 0 : q[last]!; q[high] = (guess + zag(miss[k]![high]!)) & 0xffff; } last = g[i] = high++; }
      for (let i = 0; i < 3; i++) {
        const p = g[i]!; let d = same[s++]!, c = newest[p]!; if (d) { while (--d) c = before[c]!; if (kind >= TILE) for (let k = 0; k < 4; k++) now[k] = tone[c * 4 + k]!; indices[t * 3 + i] = c; continue; }
        c = made++; before[c] = newest[p]!; newest[p] = c; indices[t * 3 + i] = c; for (let k = 0; k < 3; k++) v[c * 8 + k] = Math.round((P[k]![p]! / wide[k]!) * 65535); v[c * 8 + 3] = thing; if (kind < TILE) { v[c * 8 + 4] = FROM_PICTURE; v[c * 8 + 5] = kind; continue; }
        if (kind === TILE) { tu = (tu + zag(uv[u++]!)) & 0xffff; tv = (tv + zag(uv[u++]!)) & 0xffff; v[c * 8 + 4] = tu; v[c * 8 + 5] = tv; } else v[c * 8 + 4] = OWN_COLOUR;
        for (let k = 0; k < 4; k++) tone[c * 4 + k] = now[k] = ((now[k]! + zag(tones[k]![t4]!)) << 24) >> 24; t4++; const l = now[0]! * LUM, x = now[1]! * HUE, y = now[2]! * HUE, m = l + y / 2, h = m - y; c8[c * 16 + 12] = h + x / 2; c8[c * 16 + 13] = m; c8[c * 16 + 14] = h - x / 2; c8[c * 16 + 15] = now[3]! * SUN;
      }
      trail.push(g[0]!, g[1]!, g[2]!); trail.push(g[1]!, g[2]!, g[0]!); trail.push(g[2]!, g[0]!, g[1]!);
    }
    levels.push({ vertices, indices: indices.subarray(0, count), corners });
  }
  return { lo: [f[4]!, f[5]!, f[6]!], size, tiles: f[2]!, things: things.filter((t) => t[1] !== FLOOR), floors: things.filter((t) => t[1] === FLOOR).map((t) => ({ of: t[0], bare: t[2] > 0 })), levels };
}
