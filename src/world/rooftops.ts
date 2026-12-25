/**
 * What stands on flat roofs, so that the city looks inhabited from above: plant, vents and stair heads everywhere, pools, beds and pergolas on the
 * terraces of condos and hotels, rows of cooling towers and window cleaners' cranes on offices, helipads on two hospitals, red lamps on all that is tall.
 */
import { rng } from '../core/geo.ts';
import { TreeSpecies as T, type BuildingRec } from '../shared/city-types.ts';
import { WORLD } from '../shared/geo-ref.ts';
import type { PropId } from '../shared/prop-ids.ts';
import { roofLevel, roofRing, slopeOf } from './city.ts';
import { barOn, COVER, coverOf, covers, crests, inRing, POOLS } from './covers.ts';
import { downtown } from '../shared/sheets.ts';

const edgeDist = (r: readonly number[], x: number, z: number) => { let m = 1e9; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j]!, az = r[j + 1]!, dx = r[i]! - ax, dz = r[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return m; };

export interface RoofItem { id: PropId; x: number; y: number; z: number; yaw: number; s: number }
/** A tree in a bed: x, y, z, height, width of its crown, TreeSpecies. */
export type RoofTree = [number, number, number, number, number, number];
/** Hospitals where helicopters land (Sick Children, St. Michael's): middle, which way the ramp leads down, size. */
const PADS: readonly (readonly [number, number, number, number])[] = downtown([[-200.2, -1202.7, Math.PI / 2, 1], [427.4, -704.1, 0, 0.75]]);
/** From this height on a tower carries a red lamp, from the second one on two. */ const LAMP = 95, LAMPS = 150;
const SMALL_TREES = [T.HoneyLocust, T.Birch, T.HoneyLocust, T.Maple, T.Pine, T.Birch] as const;

/** One free spot: its middle, and the turn that lays a model's +X along the longer side. */
interface Spot { x: number; z: number; yaw: number }
/** The free part of a roof in squares of one metre, turned with its longest side. */
class Deck {
  /** Free squares, that is square metres. */ size = 0; /** Their middle. */ readonly mid: [number, number] = [0, 0];
  private readonly nu: number; private readonly nv: number; private readonly u0: number; private readonly v0: number; private readonly free: Uint8Array; private readonly rim: Float32Array; private readonly sum: Int32Array;
  constructor(r: readonly number[], holes: readonly (readonly number[])[], private readonly lx: number, private readonly lz: number, taken: (x: number, z: number) => boolean) {
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < r.length; i += 2) { const u = r[i]! * lx + r[i + 1]! * lz, v = -r[i]! * lz + r[i + 1]! * lx; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const nu = (this.nu = Math.max(1, Math.floor(u1 - u0))), nv = (this.nv = Math.max(1, Math.floor(v1 - v0))); this.u0 = u0 + (u1 - u0 - nu) / 2; this.v0 = v0 + (v1 - v0 - nv) / 2; this.free = new Uint8Array(nu * nv); this.rim = new Float32Array(nu * nv); this.sum = new Int32Array((nu + 1) * (nv + 1));
    // a square is free when its middle is inside; then every edge blots out what lies within 0.75 m and tells the squares within 7 m how far it is
    const free = this.free, rim = this.rim.fill(49), rings = [r, ...holes];
    for (let j = 0; j < nv; j++) { const v = this.v0 + j + 0.5, cut: number[] = []; for (const q of rings) for (let i = 0, k = q.length - 2; i < q.length; k = i, i += 2) { const va = -q[k]! * lz + q[k + 1]! * lx, vb = -q[i]! * lz + q[i + 1]! * lx; if (va > v !== vb > v) { const ua = q[k]! * lx + q[k + 1]! * lz, ub = q[i]! * lx + q[i + 1]! * lz; cut.push(ua + ((ub - ua) * (v - va)) / (vb - va)); } } cut.sort((a, b) => a - b); for (let q = 0; q + 1 < cut.length; q += 2) for (let i = Math.max(0, Math.ceil(cut[q]! - this.u0 - 0.5)); i < nu && i + 0.5 < cut[q + 1]! - this.u0; i++) free[j * nu + i] = 1; }
    for (const q of rings) for (let i = 0, k = q.length - 2; i < q.length; k = i, i += 2) {
      const au = q[k]! * lx + q[k + 1]! * lz - this.u0, av = -q[k]! * lz + q[k + 1]! * lx - this.v0, bu = q[i]! * lx + q[i + 1]! * lz - this.u0, bv = -q[i]! * lz + q[i + 1]! * lx - this.v0, du = bu - au, dv = bv - av, l2 = du * du + dv * dv || 1;
      for (let j = Math.max(0, Math.floor(Math.min(av, bv) - 7)), j1 = Math.min(nv - 1, Math.ceil(Math.max(av, bv) + 7)); j <= j1; j++) for (let m = Math.max(0, Math.floor(Math.min(au, bu) - 7)), m1 = Math.min(nu - 1, Math.ceil(Math.max(au, bu) + 7)); m <= m1; m++) { const c = j * nu + m; if (!free[c]) continue; const u = m + 0.5 - au, w = j + 0.5 - av, t = Math.max(0, Math.min(1, (u * du + w * dv) / l2)), eu = u - t * du, ew = w - t * dv, d = eu * eu + ew * ew; if (d < 0.5625) free[c] = 0; else if (d < rim[c]!) rim[c] = d; }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const c = j * nu + i; if (!free[c]) continue; const [x, z] = this.at(i + 0.5, j + 0.5); if (taken(x, z)) { free[c] = 0; continue; } rim[c] = Math.sqrt(rim[c]!); this.size++; this.mid[0] += x; this.mid[1] += z; }
    this.mid[0] /= this.size || 1; this.mid[1] /= this.size || 1; this.count();
  }
  private at(i: number, j: number): [number, number] { const u = this.u0 + i, v = this.v0 + j; return [u * this.lx - v * this.lz, u * this.lz + v * this.lx]; }
  private count(): void { const { nu, nv, sum, free } = this; for (let j = 0; j < nv; j++) for (let i = 0, row = 0; i < nu; i++) { row += free[j * nu + i]!; sum[(j + 1) * (nu + 1) + i + 1] = sum[j * (nu + 1) + i + 1]! + row; } }
  /** Takes the free rectangle of `w` by `d` metres, with `gap` metres of air around it, that `like` prefers; it is told the middle and how far the edge of the roof is from there. */
  take(w: number, d: number, gap: number, like: (x: number, z: number, rim: number) => number): Spot | null {
    const { nu, nv, sum, rim, free } = this; let best = -1e9, bi = 0, bj = 0, bw = 0, bd = 0, turned = false;
    for (const t of [false, true]) {
      const W = Math.ceil((t ? d : w) + gap * 2), D = Math.ceil((t ? w : d) + gap * 2), at = (i: number, j: number) => sum[j * (nu + 1) + i]!;
      for (let j = 0; j + D <= nv; j++) for (let i = 0; i + W <= nu; i++) { if (free[j * nu + i] === 0 || at(i + W, j + D) - at(i, j + D) - at(i + W, j) + at(i, j) !== W * D) continue; const u = this.u0 + i + W / 2, v = this.v0 + j + D / 2, q = like(u * this.lx - v * this.lz, u * this.lz + v * this.lx, rim[(j + (D >> 1)) * nu + i + (W >> 1)]!); if (q > best) { best = q; bi = i; bj = j; bw = W; bd = D; turned = t; } }
    }
    if (best <= -1e9) return null; const k = Math.max(0, Math.floor(gap - 0.3)); for (let j = bj + k; j < bj + bd - k; j++) for (let i = bi + k; i < bi + bw - k; i++) free[j * nu + i] = 0; this.count();
    const [x, z] = this.at(bi + bw / 2, bj + bd / 2); return { x, z, yaw: Math.atan2(-this.lz, this.lx) + (turned ? Math.PI / 2 : 0) };
  }
}

/** `height` tells whether something taller already stands on a spot. */
export function roofItems(list: BuildingRec[], heightAt: (x: number, z: number) => number): { items: RoofItem[]; vents: [number, number, number][]; trees: RoofTree[] } {
  const items: RoofItem[] = [], vents: [number, number, number][] = [], trees: RoofTree[] = [], high = crests(list);
  const peaks = new Map<string, { b: BuildingRec; y: number; a: number }>(), pads: [number, number, number][] = [];
  const area = (r: readonly number[]): number => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j]! * r[i + 1]! - r[i]! * r[j + 1]!; return Math.abs(a) / 2; };

  const topAt = (x: number, z: number): BuildingRec | null => { let t: BuildingRec | null = null; for (const b of list) if ((!t || b.y1 > t.y1) && covers(b, x, z)) t = b; return t; };
  for (const [x, z, yaw, s] of PADS) {
    const top = topAt(x, z); if (!top || top.y1 < 20) continue;
    items.push({ id: 'helipad', x, y: roofLevel(top), z, yaw, s }); pads.push([x, z, 13.8 * s]); for (let k = 13; k < 26; k += 2) pads.push([x + Math.sin(yaw) * k * s, z + Math.cos(yaw) * k * s, 1.9 * s + 0.4]);
  }
  const pools = new Map(POOLS.flatMap((p) => { const b = topAt(p[0], p[1]); return b ? [[b, p] as const] : []; }));
  const onPad = (x: number, z: number, r = 0): boolean => { for (const p of pads) { const dx = p[0] - x, dz = p[1] - z, q = p[2] + r; if (dx * dx + dz * dz < q * q) return true; } return false; };

  for (const b of list) {
    if (b.y1 >= LAMP) { const y = b.crest ? Math.max(...b.crest.filter((_, i) => i % 3 === 1)) : b.y1, k = `${b.osm ?? ''}|${b.seed}`, p = peaks.get(k), a = area(b.outer); if (!p || y > p.y + 0.05 || (y > p.y - 0.05 && a > p.a)) peaks.set(k, { b, y, a }); }
    if (b.roof || b.bare || b.y1 < 6 || b.y1 > 420 || slopeOf(b) || barOn(b)) continue; const top = roofLevel(b), plant = b.tier === 2;
    const r = roofRing(b), holes = b.holes ?? []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, lx = 1, lz = 0, best = 0;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { x0 = Math.min(x0, r[i]!); x1 = Math.max(x1, r[i]!); z0 = Math.min(z0, r[i + 1]!); z1 = Math.max(z1, r[i + 1]!); const dx = r[i]! - r[j]!, dz = r[i + 1]! - r[j + 1]!, l = Math.hypot(dx, dz); if (l > best) { best = l; lx = dx / l; lz = dz / l; } }
    const a = area(r); if (a < 60) continue; const cover = coverOf(b, high.walls(b) - b.y1), here = x0 > WORLD.minX - 60 && x1 < WORLD.maxX + 60 && z0 > WORLD.minZ - 60 && z1 < WORLD.maxZ + 60;
    const R = rng(b.seed * 7919 + 13), yaw = Math.atan2(-lx, -lz), put: [number, number, number][] = [], add = (id: PropId, q: { x: number; z: number }, turn: number, s = 1) => items.push({ id, x: q.x, y: top, z: q.z, yaw: turn, s });
    let deck: Deck | null = null; const room = (): Deck => (deck ??= new Deck(r, holes, lx, lz, (x, z) => heightAt(x, z) > b.y1 + 0.3 || onPad(x, z, 0.5)));

    if (here && cover === COVER.Pavers && a > 110) { // people sit up here
      const D = room(), F = D.size, pool = pools.get(b), S = rng(b.seed * 5003 + 71); let water: Spot | null = null;
      if (pool || (F > 240 && S() < 0.5 && (b.use === 1 || b.use === 2))) { const [mx, mz] = pool ?? D.mid; for (const s of [1, 0.8]) if (!water && (water = D.take(13 * s, 6.6 * s, 0.9, (x, z) => -((x - mx) ** 2 + (z - mz) ** 2)))) add('roof_pool', water, water.yaw + (S() < 0.5 ? 0 : Math.PI), s); }
      for (let i = 0, n = F > 900 ? 3 : F > 420 ? 2 : F > 130 ? 1 : 0; i < n; i++) { const q = D.take(4.6, 3.8, 0.8, (x, z) => S() * 3 - (water ? Math.abs(Math.hypot(x - water.x, z - water.z) - 11) * 0.25 : 0)); if (q) add('pergola', q, q.yaw + (S() < 0.5 ? 0 : Math.PI)); }
      if (F > 160) { const q = D.take(4.4, 3.2, 0.9, (_x, _z, rim) => S() * 2 + Math.min(4, rim) * 0.4); if (q) add('stair_bulkhead', q, q.yaw + (S() < 0.5 ? 0.5 : -0.5) * Math.PI); }
      for (let i = 0, n = Math.max(2, Math.min(18, Math.round(F / 42))); i < n; i++) {
        const q = D.take(4.4, 1.5, 0.3, i % 4 === 3 ? () => S() : (_x, _z, rim) => S() * 1.3 - rim); if (!q) break; add('roof_bed', q, q.yaw + (S() < 0.5 ? 0 : Math.PI), 0.92 + S() * 0.16);
        if (S() < 0.62) { const h = 3 + S() * 1.8; trees.push([q.x, top + 0.45, q.z, h, h * (0.55 + S() * 0.2), SMALL_TREES[Math.floor(S() * SMALL_TREES.length)]!]); }
      }
      for (let i = 0; i < 2; i++) { const q = D.take(1, 1, 0.5, () => S()); if (q) add('vent', q, q.yaw); } continue;
    }

    // a row of cooling towers, on offices and hospitals beside the plant room, on condos on top of it
    const tall = b.y1 > 45, works = here && (plant ? tall && a > 100 : b.y1 > 28 && a > 340 && b.use !== 1);
    if (works && R() < 0.72) { const [mx, mz] = room().mid; for (let n = Math.max(1, Math.min(4, Math.round(a / (plant ? 95 : 420)))); n > 0; n--) { const q = room().take(n * 3.6, 3.4, 0.6, (x, z) => -((x - mx) ** 2 + (z - mz) ** 2)); if (!q) continue; const c = Math.cos(q.yaw), s = -Math.sin(q.yaw); for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 3.6, p = { x: q.x + c * u, z: q.z + s * u }; add('cooling_tower', p, q.yaw); put.push([p.x, p.z, 2.4]); } vents.push([q.x, top + 3.6, q.z]); break; } }
    // the window cleaners' crane, parked along an edge
    if (here && !plant && b.y1 > 80 && b.y1 > high.walls(b) - 1 && R() < 0.6) { const q = room().take(11.2, 2.6, 0.2, (_x, _z, rim) => R() * 0.5 - rim); if (q) { const t = q.yaw + (R() < 0.5 ? 0.5 : -0.5) * Math.PI, sx = Math.sin(t), sz = Math.cos(t); add('roof_crane', { x: q.x + sx * 1.72, z: q.z + sz * 1.72 }, t); for (const k of [-6.5, -3.5, -0.5, 2.5]) put.push([q.x + sx * (k + 1.72), q.z + sz * (k + 1.72), 1.7]); } }
    if (plant) continue;

    const small = b.y1 < 30, bag: [PropId, number][] = small ? [['ac_unit', 6], ['vent', 5], ['stair_bulkhead', 1.2], ['dish', 1.1], ['antenna', 0.6], ['ac_large', 1]] : [['ac_large', 4], ['vent', 4], ['ac_unit', 3], ['stair_bulkhead', 1], ['antenna', 0.9], ['dish', 0.8]];
    if (small && b.style === 8 && a > 260) bag.push(['water_tank', 0.7]);
    const tot = bag.reduce((s, q) => s + q[1], 0), n = Math.min(26, Math.floor(a / (b.y1 > 40 ? 110 : 75) * (0.5 + R()) * (cover === COVER.Sedum ? 0.45 : 1)));
    for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
      let q = R() * tot, id = bag[0]![0]; for (const [k, w] of bag) { q -= w; if (q <= 0) { id = k; break; } }
      const big = id === 'ac_large' || id === 'stair_bulkhead' || id === 'water_tank' ? 3 : 1.3, x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
      if (!inRing(r, x, z) || edgeDist(r, x, z) < big || holes.some((h) => inRing(h, x, z)) || heightAt(x, z) > b.y1 + 0.3 || onPad(x, z, big)) continue;
      if (put.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + big)) continue;
      put.push([x, z, big]); i++; items.push({ id, x, y: top, z, yaw: yaw + (R() < 0.5 ? 0 : Math.PI / 2), s: 0.9 + R() * 0.25 }); if (id === 'vent' && R() < 0.2) vents.push([x, top + 1.5, z]);
    }
  }

  // red lamps at the corners that lie farthest apart, a step inside the edge
  for (const { b, y } of peaks.values()) {
    const c = b.crest, m = b.outer.length / 2, P = Array.from({ length: m }, (_, i): [number, number, number] => (c ? [c[i * 3]!, c[i * 3 + 1]!, c[i * 3 + 2]!] : [b.outer[i * 2]!, y, b.outer[i * 2 + 1]!])).filter((p) => p[1] > y - 0.3), mx = P.reduce((s, p) => s + p[0], 0) / P.length, mz = P.reduce((s, p) => s + p[2], 0) / P.length;
    const far = (x: number, z: number) => P.reduce((q, p) => (Math.hypot(p[0] - x, p[2] - z) > Math.hypot(q[0] - x, q[2] - z) + 0.01 ? p : q)), one = far(mx, mz), two = far(one[0], one[2]), foot = slopeOf(b) ? y - 0.35 : roofLevel(b);
    for (const p of y >= LAMPS && Math.hypot(one[0] - two[0], one[2] - two[2]) > 8 ? [one, two] : [one]) { const l = Math.hypot(mx - p[0], mz - p[2]) || 1, k = Math.min(1.1, l * 0.5) / l; items.push({ id: 'roof_light', x: p[0] + (mx - p[0]) * k, y: foot, z: p[2] + (mz - p[2]) * k, yaw: 0, s: 1 }); }
  }
  return { items, vents, trees };
}
