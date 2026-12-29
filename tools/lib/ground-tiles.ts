/** The laid ground of one part of the map (layGround), cut along the borders of squares, so that each of them is complete without its neighbours. For tools/lib/ready.ts. */
import { type GroundMesh } from '../../src/world/ground-mesh.ts';
import { K } from '../../src/world/ground.ts';
import { type Laid, TILE } from '../../src/world/ready-ground.ts';

/** Bridges, ramps, cuts and quays: what one sees from afar of the ground beside its colours. (Land that slopes has a quarter more, and is no such thing.) */
const RAISED = new Set<number>([K.Deck, K.Ballast, K.Quay, K.Side, K.Retain, K.Flank, K.Girt, K.Inner, K.Coping, K.Under]);
export interface Tiles { cols: number; rows: number; /** Row after row; null where there is nothing. */ tiles: (Laid | null)[]; /** Raised things of all squares, and from which triangle on they are those of which square. */ far: Laid; ranges: number[] }

/** Corners of one square. Those that several triangles use are there once. */
class Square {
  readonly v: number[] = []; readonly idx: number[] = []; readonly marks: number[] = []; private readonly old = new Map<number, number>(); private readonly cut = new Map<string, number>();
  constructor(private readonly all: Float32Array) {}
  /** One of the ground's own. */ keep(i: number): number { let k = this.old.get(i); if (k === undefined) { this.old.set(i, (k = this.v.length / 6)); for (let q = 0; q < 6; q++) this.v.push(this.all[i * 6 + q]!); } return k; }
  /** One on a border. */ add(p: readonly number[]): number { const key = p.map((q) => Math.round(q * 4096)).join(); let k = this.cut.get(key); if (k === undefined) { this.cut.set(key, (k = this.v.length / 6)); this.v.push(...p); } return k; }
}
type Corner = { p: number[]; /** number in the whole ground, -1 for one that a border has made */ i: number };

export function cutTiles(g: Pick<GroundMesh, 'vertices' | 'indices' | 'marks' | 'markCount'>, minX: number, minZ: number, sizeX: number, sizeZ: number): Tiles {
  const cols = Math.ceil(sizeX / TILE), rows = Math.ceil(sizeZ / TILE), { vertices: v, indices: idx } = g, squares: (Square | null)[] = new Array(cols * rows).fill(null), at = (c: number, r: number): Square => (squares[r * cols + c] ??= new Square(v)), col = (x: number): number => Math.min(cols - 1, Math.max(0, Math.floor((x - minX) / TILE))), row = (z: number): number => Math.min(rows - 1, Math.max(0, Math.floor((z - minZ) / TILE)));
  const corner = (i: number): Corner => ({ p: Array.from(v.subarray(i * 6, i * 6 + 6)), i });
  /** Where the edge from `a` to `b` meets a border: worked out from the same end by both squares. */
  const meet = (a: Corner, b: Corner, axis: 0 | 2, line: number): Corner => {
    if (a.p[0]! > b.p[0]! || (a.p[0] === b.p[0] && a.p[2]! > b.p[2]!)) [a, b] = [b, a]; const t = (line - a.p[axis]!) / (b.p[axis]! - a.p[axis]!), p = a.p.map((q, k) => Math.fround(q + (b.p[k]! - q) * t)); p[axis] = line; p[5] = a.p[5]!;
    if (a.p[3] === a.p[0] && a.p[4] === a.p[2] && b.p[3] === b.p[0] && b.p[4] === b.p[2]) { p[3] = p[0]!; p[4] = p[2]!; } return { p, i: -1 };
  };
  const side = (poly: Corner[], axis: 0 | 2, line: number, more: boolean): Corner[] => { const out: Corner[] = []; for (let i = 0; i < poly.length; i++) { const a = poly[i]!, b = poly[(i + 1) % poly.length]!, A = more ? a.p[axis]! - line : line - a.p[axis]!, B = more ? b.p[axis]! - line : line - b.p[axis]!; if (A >= 0) out.push(a); if ((A > 0 && B < 0) || (A < 0 && B > 0)) out.push(meet(a, b, axis, line)); } return out; };
  const put = (s: Square, poly: Corner[]): void => { const n = poly.map((q) => (q.i < 0 ? s.add(q.p) : s.keep(q.i))); for (let k = 1; k + 1 < n.length; k++) if (n[0] !== n[k] && n[k] !== n[k + 1] && n[0] !== n[k + 1]) s.idx.push(n[0]!, n[k]!, n[k + 1]!); };
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]!, b = idx[t + 1]!, c = idx[t + 2]!, xs = [v[a * 6]!, v[b * 6]!, v[c * 6]!], zs = [v[a * 6 + 2]!, v[b * 6 + 2]!, v[c * 6 + 2]!], c0 = col(Math.min(...xs) + 1e-4), c1 = col(Math.max(...xs) - 1e-4), r0 = row(Math.min(...zs) + 1e-4), r1 = row(Math.max(...zs) - 1e-4);
    if (c0 >= c1 && r0 >= r1) { const s = at(Math.min(c0, c1), Math.min(r0, r1)); s.idx.push(s.keep(a), s.keep(b), s.keep(c)); continue; }
    let strip: Corner[] = [corner(a), corner(b), corner(c)]; for (let q = c0; q <= c1; q++) {
      const line = minX + (q + 1) * TILE, own = q < c1 ? side(strip, 0, line, false) : strip; if (q < c1) strip = side(strip, 0, line, true);
      let rest = own; for (let r = r0; r <= r1 && rest.length > 2; r++) { const line = minZ + (r + 1) * TILE, mine = r < r1 ? side(rest, 2, line, false) : rest; if (r < r1) rest = side(rest, 2, line, true); if (mine.length > 2) put(at(q, r), mine); }
    }
  }
  const mf = new Float32Array(g.marks), mu = new Uint32Array(g.marks); for (let i = 0; i < g.markCount; i++) at(col(mf[i * 12]!), row(mf[i * 12 + 1]!)).marks.push(i);
  const far = new Square(v), ranges: number[] = []; for (const s of squares) { ranges.push(far.idx.length / 3); if (!s) continue; for (let t = 0; t < s.idx.length; t += 3) if (RAISED.has(s.v[s.idx[t]! * 6 + 5]!)) for (let k = 0; k < 3; k++) { const o = s.idx[t + k]! * 6; far.idx.push(far.add(s.v.slice(o, o + 6))); } } ranges.push(far.idx.length / 3);
  const laid = (s: Square): Laid => { const marks = new ArrayBuffer(s.marks.length * 48), u = new Uint32Array(marks); s.marks.forEach((i, k) => u.set(mu.subarray(i * 12, i * 12 + 12), k * 12)); return { v: Float32Array.from(s.v), idx: Uint32Array.from(s.idx), marks }; };
  return { cols, rows, tiles: squares.map((s) => (s && (s.idx.length || s.marks.length) ? laid(s) : null)), far: laid(far), ranges };
}
