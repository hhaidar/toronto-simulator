/**
 * Spends the wall budget where it shows. Every possible simplification – dropping a roof box, joining two wings of nearly
 * the same height, straightening a corner – is priced in cubic metres of misplaced building per wall saved, and the
 * cheapest ones are taken first until the city fits. Corners shared by several blocks move together, so no gaps open up.
 */
import Flatbush from 'flatbush';
import type { Block } from './buildings-massing.ts';
import { tidy } from './buildings-massing.ts';
import { asOuter, bounds, despike, inShape, interiorPoint, perimeter, pointSeg, segHit, shapeArea, squareUp, unionShapes, type Ring, type Shape } from './buildings-geom.ts';

const corners = (s: Shape) => s.outer.length / 2 + s.holes.reduce((a, h) => a + h.length / 2, 0);
export const countEdges = (b: Block[]) => b.reduce((a, q) => a + corners(q.shape), 0);

/** Metres of wall two outlines have in common. */
function sharedWall(a: Shape, b: Shape): number {
  const [ax0, az0, ax1, az1] = bounds(a.outer), [bx0, bz0, bx1, bz1] = bounds(b.outer);
  if (ax0 > bx1 + 0.2 || bx0 > ax1 + 0.2 || az0 > bz1 + 0.2 || bz0 > az1 + 0.2) return 0;
  let sum = 0;
  const rings = [b.outer, ...b.holes];
  for (const r of [a.outer, ...a.holes]) for (let i = 0; i < r.length; i += 2) {
    const px = r[i]!, pz = r[i + 1]!, qx = r[(i + 2) % r.length]!, qz = r[(i + 3) % r.length]!, L = Math.hypot(qx - px, qz - pz), n = Math.max(1, Math.round(L / 1.5));
    for (let k = 0; k < n; k++) {
      const x = px + ((qx - px) * (k + 0.5)) / n, z = pz + ((qz - pz) * (k + 0.5)) / n;
      if (rings.some((o) => { for (let j = 0; j < o.length; j += 2) if (pointSeg(x, z, o[j]!, o[j + 1]!, o[(j + 2) % o.length]!, o[(j + 3) % o.length]!).d < 0.12) return true; return false; })) sum += L / n;
    }
  }
  return sum;
}

/** How much a detail at (x, z) matters, 0..1: street fronts fully, back yards less. */
export type Exposure = (x: number, z: number) => number;

/** Joins and drops whole blocks that cost less than `limit` m³ per wall saved. */
export function mergeBlocks(all: Block[], limit: number, seen: Exposure): Block[] {
  const props = new Map<number, Block[]>();
  for (const b of all) { const l = props.get(b.prop); if (l) l.push(b); else props.set(b.prop, [b]); }
  const out: Block[] = [];
  for (const list of props.values()) {
    const l = list.map((b) => ({ ...b })), weight = new Map<Block, number>();
    const show = (b: Block) => { let w = weight.get(b); if (w === undefined) { const o = b.shape.outer; w = 0; for (let i = 0; i < o.length; i += 2) w = Math.max(w, seen(o[i]!, o[i + 1]!)); if (b.y1 > 40) w = Math.max(w, 0.75); weight.set(b, w); } return w; };
    for (;;) {
      let best = limit, act: (() => void) | null = null;
      for (let i = 0; i < l.length; i++) {
        const b = l[i]!, a = shapeArea(b.shape), top = b.y1 - b.y0;
        const rests = l.some((c) => c !== b && Math.abs(c.y0 - b.y1) < 0.05 && c.y0 > 0 && inShape(...interiorPoint(c.shape), b.shape));
        if (b.tier === 1 && !b.hangs && !rests) { // a roof box or upper storey nobody stands on
          const c = (a * top * (b.y0 > 40 ? 1.5 : 0.7 * show(b))) / corners(b.shape);
          if (c < best) { best = c; act = () => { l.splice(i, 1); }; }
        } else if (b.tier === 0 && l.length === 1 && a < 60 && b.y1 < 5) { // garden shed
          const c = (a * top * 0.7 * show(b)) / corners(b.shape);
          if (c < best) { best = c; act = () => { l.splice(i, 1); }; }
        }
        for (let j = 0; j < l.length; j++) {
          const o = l[j]!;
          if (j === i || o.hangs || b.hangs || o.ridge || b.ridge || Math.abs(o.y0 - b.y0) > 0.05 || shapeArea(o.shape) < a || (shapeArea(o.shape) === a && j < i)) continue;
          const step = Math.abs(o.y1 - b.y1) * show(b), cheap = (a * step) / Math.max(4, corners(b.shape));
          if (cheap >= best || sharedWall(b.shape, o.shape) < 1.5) continue;
          const u = tidy(unionShapes([b.shape], [o.shape]), 0.05, 4);
          if (u.length !== 1) continue;
          const saved = corners(b.shape) + corners(o.shape) - corners(u[0]!), c = saved > 0 ? (a * step) / saved : Infinity;
          if (c < best) { best = c; act = () => {
            // whatever stood on either roof now stands on the joint one
            for (const k of l) if (k !== b && k !== o && k.y0 > 0 && (Math.abs(k.y0 - b.y1) < 0.05 || Math.abs(k.y0 - o.y1) < 0.05) && inShape(...interiorPoint(k.shape), u[0]!)) k.y0 = o.y1;
            o.shape = u[0]!;
            l.splice(i, 1);
          }; }
        }
      }
      if (!act) break;
      act();
      for (let i = l.length - 1; i >= 0; i--) if (l[i]!.y1 <= l[i]!.y0 + 0.8) l.splice(i, 1);
    }
    out.push(...l);
  }
  return out;
}

/** Would the ring still be free of crossings with corner i gone? */
function staysSimple(r: Ring, i: number): boolean {
  const n = r.length, p = (i + n - 2) % n, q = (i + 2) % n, ax = r[p]!, az = r[p + 1]!, bx = r[q]!, bz = r[q + 1]!;
  for (let j = 0; j < n; j += 2) {
    const k = (j + 2) % n;
    if (j === p || j === i || j === q || k === p) continue;
    if (segHit(ax, az, bx, bz, r[j]!, r[j + 1]!, r[k]!, r[k + 1]!) >= 0) return false;
  }
  const m: Ring = r.filter((_, j) => j !== i && j !== i + 1);
  return Math.sign(area2(m)) === Math.sign(area2(r));
}
const area2 = (r: Ring) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j]! * r[i + 1]! - r[i]! * r[j + 1]!; return a; };

/** Outline parts nobody can see: where a lower block meets a taller one, its edge may run anywhere inside the taller one. */
function hideSeams(l: Block[]): void {
  const ground = l.filter((b) => b.tier === 0 && !b.ridge).sort((a, b) => a.y1 - b.y1);
  for (const [i, b] of ground.entries()) {
    const taller = ground.slice(i + 1).filter((c) => c.y1 >= b.y1 && sharedWall(b.shape, c.shape) > 1.5);
    if (!taller.length) continue;
    const r = b.shape.outer;
    for (let again = true; again && r.length > 8;) {
      again = false;
      for (let k = 0; k < r.length; k += 2) {
        const n = r.length, p = (k + n - 2) % n, q = (k + 2) % n, ax = r[p]!, az = r[p + 1]!, bx = r[k]!, bz = r[k + 1]!, cx = r[q]!, cz = r[q + 1]!;
        // only corners where the block would grow, and grow into the taller neighbour
        if ((bx - ax) * (cz - az) - (cx - ax) * (bz - az) <= 1e-6) continue;
        const inside = (x: number, z: number) => taller.some((t) => inShape(x, z, t.shape) && [t.shape.outer, ...t.shape.holes].every((o) => { for (let j = 0; j < o.length; j += 2) if (pointSeg(x, z, o[j]!, o[j + 1]!, o[(j + 2) % o.length]!, o[(j + 3) % o.length]!).d < 0.2) return false; return true; }));
        let ok = true;
        const L = Math.hypot(cx - ax, cz - az), m = Math.max(3, Math.ceil(L / 0.8));
        for (let t = 1; t < m && ok; t++) ok = inside(ax + ((cx - ax) * t) / m, az + ((cz - az) * t) / m);
        if (!ok || !staysSimple(r, k)) continue;
        r.splice(k, 2);
        again = true;
        break;
      }
    }
  }
}

/** Straightens every outline, except corners that touch another block on the ground. */
function squareAll(all: Block[]): void {
  const segs: { ax: number; az: number; bx: number; bz: number; b: Block }[] = [];
  for (const b of all) if (b.tier === 0) for (const r of [b.shape.outer, ...b.shape.holes]) for (let i = 0; i < r.length; i += 2) segs.push({ ax: r[i]!, az: r[i + 1]!, bx: r[(i + 2) % r.length]!, bz: r[(i + 3) % r.length]!, b });
  const tree = new Flatbush(segs.length);
  for (const s of segs) tree.add(Math.min(s.ax, s.bx), Math.min(s.az, s.bz), Math.max(s.ax, s.bx), Math.max(s.az, s.bz));
  tree.finish();
  for (const b of all) {
    const up = b.tier === 1, a = shapeArea(b.shape), D = 0.2;
    const fixed = up ? undefined : (x: number, z: number) => tree.search(x - D, z - D, x + D, z + D).some((k) => { const s = segs[k]!; return s.b !== b && pointSeg(x, z, s.ax, s.az, s.bx, s.bz).d < D; });
    const walls = perimeter(b.shape.outer), allow = 5 + walls / (up ? 24 : 16), cap = 12 + walls / 22;
    let outer = squareUp(b.shape.outer, Math.min(up ? 14 : 5, a * (up ? 0.03 : 0.014)), Math.min(up ? 40 : 14, a * (up ? 0.07 : 0.035)), allow, up ? 3.5 : 2.6, fixed);
    // folded or rippling fronts would eat the budget of a whole street: keep only their larger moves
    for (let k = 1.5; k < 12 && outer.length / 2 > cap; k *= 1.5) outer = squareUp(outer, 5, Math.min(26 * k, a * 0.02 * k), cap, 2.6 + k * 0.5, fixed);
    b.shape = { outer: despike(outer), holes: b.shape.holes.map((h) => despike(squareUp(h, 3, 10, 8, 2.4, fixed))) };
  }
}

/** Whole pass: tidy what can move freely, then join and drop the least useful blocks until `most` walls remain. */
export function slimCity(all: Block[], most: number, seen: Exposure, log: (s: string) => void = () => {}): Block[] {
  let limit = 9, out = all;
  for (; limit < 200; limit *= 1.18) {
    out = mergeBlocks(all, limit, seen).map((b) => ({ ...b, shape: { outer: asOuter(b.shape.outer.slice()), holes: b.shape.holes.map((h) => h.slice()) } }));
    const props = new Map<number, Block[]>();
    for (const b of out) { const l = props.get(b.prop); if (l) l.push(b); else props.set(b.prop, [b]); }
    const n0 = countEdges(out);
    for (const l of props.values()) hideSeams(l);
    squareAll(out);
    const n1 = countEdges(out);
    log(`budget: ≤ ${limit.toFixed(1)} m³ per wall → ${out.length} blocks, ${n0} → ${n1} walls`);
    if (n1 <= most) break;
  }
  return out;
}
