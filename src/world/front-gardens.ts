/** Plants before houses: beds beside the steps, clipped hedges along the pavement, pots at the door. Where they are was decided by tools/data/extras/homes.ts. Runs inside planting.ts. */
import type { Poly } from '../shared/city-types.ts';
import { boundsOf, Mask, type Rand } from '../sim/util.ts';
import { HEDGE, PART, STANDS, TREAD, type HomesFile } from './homes-types.ts';

/** The part of planting.ts that this works with. */
export interface Gardener {
  R: Rand; soil: { ring: number[]; stone?: number }[];
  put(kind: string, x: number, z: number, yaw: number, size?: number, high?: number, tint?: number, y?: number): void;
  colour(kind: string, x: number, z: number): number; block(x: number, z: number, r: number): void;
  fill(ring: readonly number[], recipe: number, depth: (x: number, z: number) => number, wide: number, full?: number, y?: number): void;
}
const G = 0.15, area = (r: readonly number[]): number => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return a / 2; };
/** The same outline the way planting.ts wants it. */
const turned = (r: number[]): number[] => { if (area(r) >= 0) return r; const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; };
const boxOf = (x: number, z: number, yaw: number, x0: number, x1: number, z0: number, z1: number): number[] => { const c = Math.cos(yaw), s = Math.sin(yaw); return turned([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([a, b]) => [x + c * a! + s * b!, z - s * a! + c * b!])); };

const inside = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const zi = r[i + 1]!, zj = r[j + 1]!; if (zi > z !== zj > z && x < ((r[j]! - r[i]!) * (z - zi)) / (zj - zi) + r[i]!) c = !c; } return c; };
/** Finds what may be at a place; things are filed by the squares that their bounds touch. */
class Near<T> {
  private readonly cells = new Map<number, T[]>(); constructor(private readonly size: number) {}
  private each(x0: number, z0: number, x1: number, z1: number, f: (k: number) => void): void { const s = this.size; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) f((i + 8192) * 16384 + j + 8192); }
  add(v: T, x0: number, z0: number, x1: number, z1: number): void { this.each(x0, z0, x1, z1, (k) => { const l = this.cells.get(k); if (l) l.push(v); else this.cells.set(k, [v]); }); }
  at(x: number, z: number): readonly T[] { return this.cells.get((Math.floor(x / this.size) + 8192) * 16384 + Math.floor(z / this.size) + 8192) ?? []; }
  about(x0: number, z0: number, x1: number, z1: number): Set<T> { const o = new Set<T>(); this.each(x0, z0, x1, z1, (k) => { for (const v of this.cells.get(k) ?? []) o.add(v); }); return o; }
}

export class FrontGardens {
  private readonly beds = new Mask(0.5); private readonly yards = new Mask(0.5); private readonly lawns = new Near<Poly>(16); private readonly mine = new Set<Poly>();
  constructor(private readonly h: HomesFile, grass: readonly Poly[]) {
    for (const b of h.beds) this.beds.fill({ outer: b.slice(2) }); for (const p of grass) this.lawns.add(p, ...boundsOf(p.outer));
    for (const y of h.yards) { this.yards.fill({ outer: y }); for (const u of [0.15, 0.5, 0.85]) for (const v of [0.3, 0.6, 0.9]) { const at = (k: number): number => (y[k]! * (1 - u) + y[k + 2]! * u) * v + (y[k + 6]! * (1 - u) + y[k + 4]! * u) * (1 - v), p = this.lawn(at(0), at(1)); if (p) this.mine.add(p); } }
  }
  private lawn(x: number, z: number): Poly | undefined { return this.lawns.at(x, z).find((p) => inside(p.outer, x, z) && !p.holes?.some((q) => inside(q, x, z))); }
  /** A street tree in one of these beds needs none of its own. */
  hasBed(x: number, z: number): boolean { return this.beds.at(x, z); }
  /** Lawn before a house is mown, however small it is. */
  mows(p: Poly): boolean { return this.mine.has(p); }
  /** Is this place in a front garden? */
  covers(x: number, z: number): boolean { return this.yards.at(x, z); }

  /**
   * The edges of the lawns once all holes for beds, steps and paths are cut out of them: holes overlap and reach over the edge of the lawn. Each edge
   * [x0, z0, x1, z1] has the grass on its left as seen from above; only what still parts grass from something else stays.
   */
  trim(lines: number[], rings: readonly number[][]): number[] {
    if (!rings.length) return lines; const holes = new Near<number[]>(4), edges = new Near<number>(4), out: number[] = []; for (const r of rings) holes.add(r, ...boundsOf(r)); const E = 0.012, box = (o: number, d: number): [number, number, number, number] => [Math.min(lines[o]!, lines[o + 2]!) - d, Math.min(lines[o + 1]!, lines[o + 3]!) - d, Math.max(lines[o]!, lines[o + 2]!) + d, Math.max(lines[o + 1]!, lines[o + 3]!) + d], near: number[] = [];
    for (let o = 0; o < lines.length; o += 4) if (holes.about(...box(o, 0.05)).size) { near.push(o); edges.add(o, ...box(o, 0)); } else out.push(lines[o]!, lines[o + 1]!, lines[o + 2]!, lines[o + 3]!);
    const green = (x: number, z: number): boolean => !holes.at(x, z).some((r) => inside(r, x, z)) && !!this.lawn(x, z);
    for (const o of near) {
      const ax = lines[o]!, az = lines[o + 1]!, dx = lines[o + 2]! - ax, dz = lines[o + 3]! - az, L = Math.hypot(dx, dz); if (L < 0.004) continue; const cuts = [0, 1], cut = (t: number): void => { if (t > 1e-4 && t < 1 - 1e-4) cuts.push(t); };
      for (const p of edges.about(...box(o, 0.02))) {
        if (p === o) continue; const bx = lines[p]! - ax, bz = lines[p + 1]! - az, ex = lines[p + 2]! - lines[p]!, ez = lines[p + 3]! - lines[p + 1]!, den = dx * ez - dz * ex, l = Math.hypot(ex, ez);
        if (Math.abs(den) < 0.02 * L * l) { for (const [x, z] of [[bx, bz], [bx + ex, bz + ez]] as const) if (Math.abs(x * dz - z * dx) < 0.03 * L) cut((x * dx + z * dz) / (L * L)); } // side by side
        else { const t = (bx * ez - bz * ex) / den, u = (bx * dz - bz * dx) / den; if (u > -0.02 && u < 1.02) cut(t); }
      }
      cuts.sort((a, b) => a - b); let from = -1; const flush = (to: number): void => { if (from >= 0) out.push(ax + dx * from, az + dz * from, ax + dx * to, az + dz * to); from = -1; };
      for (let k = 1; k < cuts.length; k++) { const a = cuts[k - 1]!, b = cuts[k]!; if ((b - a) * L < 0.003) continue; const x = ax + (dx * (a + b)) / 2, z = az + (dz * (a + b)) / 2, nx = (-dz / L) * E, nz = (dx / L) * E, keep = green(x + nx, z + nz) && !green(x - nx, z - nz); if (keep && from < 0) from = a; if (!keep) flush(a); } flush(1);
    }
    return out;
  }

  /** `dig` turns lawn into a bed, `cut` only takes the lawn away; `rim` is the distance to an outline. */
  plant(g: Gardener, grass: Mask, dig: (ring: number[]) => void, cut: (ring: number[]) => void, rim: (ring: readonly number[], x: number, z: number) => number): void {
    const { h } = this, R = g.R, green = (ring: readonly number[]): boolean => { let x = 0, z = 0, any = false; const n = ring.length / 2; for (let i = 0; i < n; i++) { x += ring[i * 2]! / n; z += ring[i * 2 + 1]! / n; any ||= grass.at(ring[i * 2]!, ring[i * 2 + 1]!); } return any || grass.at(x, z); };
    const bare = (ring: number[]): void => { if (green(ring)) cut(ring); }, M = 0.04;
    // floors, steps and paths stand on the lawn, where there is one; a little more than their own ground, so that no strips of grass stay between them
    for (const id in h.models) { const q = STANDS[id]; if (q) for (const [x, , z, yaw, s] of h.models[id] as [number, number, number, number, number][]) { bare(boxOf(x, z, yaw, -q.hw * s - M, q.hw * s + M, -q.floor * s - M, 0.3)); for (const m of q.steps) bare(boxOf(x, z, yaw, (m - q.wide / 2) * s - M, (m + q.wide / 2) * s + M, -(q.floor + 2 * TREAD) * s - M, -q.floor * s)); } }
    for (const [k, x, , z, yaw, a = 0, b = 0] of h.parts as number[][]) { if (k === PART.Path) bare(boxOf(x!, z!, yaw!, -b / 2 - M, b / 2 + M, -a, M)); else if (k === PART.Steps) bare(boxOf(x!, z!, yaw!, -a / 2 - M, a / 2 + M, -1 - M, 0.3)); else if (k === PART.Plate) bare(boxOf(x!, z!, yaw!, -a / 2 - M, a / 2 + M, -b - M, 0.3)); }
    const strip = (ring: number[], stone: boolean): void => { if (stone) { bare(ring); g.soil.push({ ring, stone: 0.15 }); } else if (green(ring)) dig(ring); else g.soil.push({ ring }); };
    // hedges first: nothing else grows into them
    for (const [kind, high, x0, z0, x1, z1] of h.hedges as [number, number, number, number, number, number][]) {
      const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, n = Math.max(1, Math.round(L)), w = 0.25, ring = turned([x0 - uz * w, z0 + ux * w, x1 - uz * w, z1 + ux * w, x1 + uz * w, z1 - ux * w, x0 + uz * w, z0 - ux * w]); strip(ring, false);
      for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * L, x = x0 + ux * t, z = z0 + uz * t; g.put(HEDGE[kind % HEDGE.length]!, x, z, Math.atan2(-uz, ux) + (R.next() < 0.5 ? Math.PI : 0), (L / n) * 1.02, high * R.range(0.985, 1.015)); g.block(x, z, 0.42); }
    }
    for (const [recipe, stone, ...pts] of h.beds) {
      const ring = turned(pts), a = Math.abs(area(ring)); let round = 0; for (let i = 0, n = ring.length; i < n; i += 2) { const j = (i + 2) % n; round += Math.hypot(ring[j]! - ring[i]!, ring[j + 1]! - ring[i + 1]!); }
      strip(ring, stone === 1); g.fill(ring, recipe!, (x, z) => rim(ring, x, z) - (stone ? 0.13 : 0), Math.min(2.7, (4 * a) / round), 0.94, stone ? G + 0.1 : G);
    }
    for (const [kind, x, y, z, size] of h.plants) g.put(kind, x, z, R.next() * 6.283, size * R.range(0.92, 1.08), 1, g.colour(kind, x, z), G + y);
  }
}
