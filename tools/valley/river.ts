/**
 * The Don and its branches on the Don Valley sheet: where the water runs, how wide and how high. The lines and the outlines come from the map (© OpenStreetMap contributors, ODbL), the heights from the measured
 * ground, evened out so that the water never runs uphill. mesh.ts digs the bed, src/world/river.ts draws the water.
 */
import { LAKE_Y, WORLD } from '../../src/shared/geo-ref.ts';
import { riseAt } from '../../src/shared/rise.ts';
import { SHEET, SHEETS } from '../../src/shared/sheets.ts';
import { V_BOX, INLAND, LOW_FREE, V_CELL, V_H, V_W } from '../../src/shared/valley.ts';
import { areas } from '../data/streets-ground.ts';
import type { Osm } from '../data/streets-osm.ts';
import { Field, inter, pointAt, rect, union, setArea, tidy, type Line } from '../data/streets-geom.ts';
import { groundAt } from './ground.ts';
import { reliefAt } from './relief.ts';

/** Height above the sea that counts as zero (as in heights.ts), metres between two stations, metres that the drawn water reaches under its banks. */
const SHORE = 76.6, EVERY = 12, UNDER = 7.5;
/** From here to where the harbour begins the river is as wide as the map has it, up to so many metres on each side of its middle; further up its outline and its line do not always fit together. */
const WIDE = { from: INLAND - 30, to: 4725, most: 95, else: 34 };
/** Half its width where the map has no outline. */
const HALF = (name: string): number => (/Creek/.test(name) ? 2.6 : /Branch/.test(name) ? 6.2 : 11.5);
/** Yellow Creek comes out of its pipe in the ravine between South and North Rosedale, which only the map with the town before the valley has. */
const BROOKS = SHEET === SHEETS.east ? /^(Taylor[- ]Massey|Yellow) Creek$/ : /^Taylor[- ]Massey Creek$/;
/** x, z, height of the water, metres of it to the left and to the right of the line, looking downstream. */
export type Station = [x: number, z: number, y: number, left: number, right: number];

export function rivers(osm: Osm): Station[][] {
  const ways = osm.ways.filter((w) => (w.tags.waterway === 'river' || (w.tags.waterway === 'stream' && BROOKS.test(w.tags.name ?? ''))) && !w.tags.tunnel && (BROOKS.test(w.tags.name ?? '') || /^Don River|^Taylor/.test(w.tags.name ?? ''))), at = (r: number) => osm.pos.get(r)!;
  const near = (r: number): boolean => { const p = osm.pos.get(r); return !!p && p[0]! > V_BOX.minX - 60 && p[0]! < WORLD.maxX + 60 && Math.abs(p[1]!) < WORLD.maxZ + 60; };
  // the water runs from the first point of each line to its last; seen from below it never falls, seen from above it never rises, and it lies between the two
  const down = new Map<number, number[]>(), up = new Map<number, number[]>(), raw = new Map<number, number>();
  for (const w of ways) for (let i = 0; i < w.refs.length; i++) { const r = w.refs[i]!; if (!near(r)) continue; if (!raw.has(r)) { const [x, z] = at(r) as [number, number]; let y = Infinity; for (let a = 0; a < 9; a++) { const h = groundAt(x + (a ? 7 * Math.cos(a * 0.785) : 0), z + (a ? 7 * Math.sin(a * 0.785) : 0)); if (h < y) y = h; } raw.set(r, y); } const n = w.refs[i + 1]; if (n !== undefined && near(n)) { (down.get(r) ?? down.set(r, []).get(r)!).push(n); (up.get(n) ?? up.set(n, []).get(n)!).push(r); } }
  const pass = (next: Map<number, number[]>, before: Map<number, number[]>, pick: (a: number, b: number) => number): Map<number, number> => { const out = new Map<number, number>(), left = new Map([...raw.keys()].map((r) => [r, before.get(r)?.length ?? 0])), todo = [...raw.keys()].filter((r) => !left.get(r)); for (let k = 0; k < todo.length; k++) { const r = todo[k]!; let y = raw.get(r)!; for (const b of before.get(r) ?? []) y = pick(y, out.get(b) ?? y); out.set(r, y); for (const n of next.get(r) ?? []) { const l = left.get(n)! - 1; left.set(n, l); if (!l) todo.push(n); } } return out; };
  const falls = pass(down, up, Math.min), climbs = pass(up, down, Math.max), level = (r: number): number => ((falls.get(r) ?? raw.get(r)!) + (climbs.get(r) ?? raw.get(r)!)) / 2;
  const wet = new Field(inter(union(...areas(osm, (t) => t.water === 'river' || t.waterway === 'riverbank').map((a) => a.set)), rect(V_BOX.minX, WORLD.minZ, WORLD.maxX, WORLD.maxZ))), out: Station[][] = [];
  for (const w of ways) {
    const refs = w.refs.filter(near); if (refs.length < 2) continue; const line: Line = refs.flatMap((r) => [at(r)[0]!, at(r)[1]!]), run = [0]; for (let i = 2; i < line.length; i += 2) run.push(run.at(-1)! + Math.hypot(line[i]! - line[i - 2]!, line[i + 1]! - line[i - 1]!));
    const L = run.at(-1)!, n = Math.max(1, Math.round(L / EVERY)), half = HALF(w.tags.name ?? ''), piped = w.tags.name === 'Yellow Creek'; /* (it comes to light at the foot of the slope at the seam, not on it) */ let open: Station[] = [];
    for (let k = 0, i = 0; k <= n; k++) {
      const s = (L * k) / n; while (i < refs.length - 2 && run[i + 1]! < s) i++; const t = run[i + 1]! > run[i]! ? Math.min(1, (s - run[i]!) / (run[i + 1]! - run[i]!)) : 0, p = pointAt(line, s), a = pointAt(line, Math.max(0, s - 5)), b = pointAt(line, Math.min(L, s + 5)), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l;
      const high = level(refs[i]!) + (level(refs[i + 1]!) - level(refs[i]!)) * t, lake = LAKE_Y + 0.08 - riseAt(p.x, p.z), mouth = p.z > INLAND, y = mouth ? lake : Math.max(lake, (high - SHORE - riseAt(p.x, p.z)) * LOW_FREE(p.x, p.z)); /* (never lower than the lake it runs into) */ if (!(y < -0.8) || (!mouth && reliefAt(p.x, p.z) > -0.8) || (piped && LOW_FREE(p.x, p.z) < 0.97)) { if (open.length > 1) out.push(open); open = []; continue; }
      const reach = (sx: number, sz: number): number => { if (!wet.inside(p.x, p.z)) return half; const most = p.z > WIDE.from && p.z < WIDE.to ? WIDE.most : WIDE.else; for (let d = 1; d < most; d++) if (!wet.inside(p.x + sx * d, p.z + sz * d)) return Math.max(half * 0.6, d - 0.5); return half; }; // (downstream along dx, dz: left is where z runs into x)
      open.push([p.x, p.z, y, reach(dz, -dx), reach(-dz, dx)]);
    }
    if (open.length > 1) out.push(open);
  }
  // no sudden changes of width
  for (const r of out) for (const k of [3, 4] as const) for (let round = 0; round < 2; round++) { const v = r.map((q) => q[k]); for (let i = 1; i + 1 < r.length; i++) r[i]![k] = (v[i - 1]! + v[i]! * 2 + v[i + 1]!) / 4; }
  return out;
}

/** The open water at the mouth of the Don as the map has it, from the bridges of Lake Shore Boulevard to the edge of the sheet: there the river has no line any more that its width could be measured from. */
export function basin(osm: Osm): Field {
  return new Field(tidy(inter(union(...areas(osm, (t) => t.natural === 'water' && t.amenity !== 'fountain' && t.water !== 'pond').filter((a) => a.tags.water || setArea(a.set) > 2000).map((a) => a.set)), rect(MOUTH[0] - 60, MOUTH[1] - 60, MOUTH[2] + 60, 9000)), 0.3));
}
/** x0, z0, x1 of that stretch; it ends in the south with the sheet. */
const MOUTH = [-1690, 4705, -1500] as const;
/** Smooth noise between 0 and 1, `size` metres from one hill to the next. */
function wave(x: number, z: number, size: number): number {
  const u = x / size, v = z / size, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, a = p * p * (3 - 2 * p), b = q * q * (3 - 2 * q), r = (m: number, n: number): number => { const s = Math.sin(m * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); };
  return (r(i, j) * (1 - a) + r(i + 1, j) * a) * (1 - b) + (r(i, j + 1) * (1 - a) + r(i + 1, j + 1) * a) * b;
}
/** No bank of a river is a line drawn with a ruler: by so many metres the edge of the water leaves the outline of the map, in long bays and points with small ones on them. */
export const winding = (x: number, z: number): number => (wave(x, z, 47) - 0.5) * 10 + (wave(x + 400, z + 200, 19) - 0.5) * 4.4;
/** Metres to both sides of the water's edge over which a bank rises evenly, and how much for each of them; the eight neighbours of a point in the grid with their weight. */
const FLAT = 6, AROUND = [[-1, 2], [1, 2], [-V_W, 2], [V_W, 2], [-V_W - 1, 1], [-V_W + 1, 1], [V_W - 1, 1], [V_W + 1, 1]] as const;
/** The bed of the river in the grid of the valley: a little deeper than one's knees, banks that stand above the water. `near`: metres to the next road, which goes first. */
export function dig(h: Float32Array, near: Float32Array, tol: Float32Array, all: readonly Station[][], open?: Field): void {
  const best = new Map<number, [d: number, y: number, half: number]>(), R = 14;
  for (const r of all) for (let i = 1; i < r.length; i++) {
    const [x0, z0, y0, l0, r0] = r[i - 1]!, [x1, z1, y1, l1, r1] = r[i]!, dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz, wide = Math.max(l0, r0, l1, r1) + R; if (L2 < 1e-6) continue;
    for (let j = Math.max(0, Math.ceil((Math.min(z0, z1) - wide - WORLD.minZ) / V_CELL)); j <= Math.min(V_H - 1, (Math.max(z0, z1) + wide - WORLD.minZ) / V_CELL); j++) for (let k = Math.max(0, Math.ceil((Math.min(x0, x1) - wide - V_BOX.minX) / V_CELL)); k <= Math.min(V_W - 1, (Math.max(x0, x1) + wide - V_BOX.minX) / V_CELL); k++) {
      const x = V_BOX.minX + k * V_CELL, z = WORLD.minZ + j * V_CELL, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2)), ox = x - x0 - dx * t, oz = z - z0 - dz * t, left = ox * dz - oz * dx > 0, d = Math.hypot(ox, oz) - (left ? l0 + (l1 - l0) * t : r0 + (r1 - r0) * t), half = (l0 + r0 + (l1 + r1 - l0 - r0) * t) / 2, o = j * V_W + k; if (d > R) continue;
      const b = best.get(o); if (!b || d < b[0]) best.set(o, [d, y0 + (y1 - y0) * t, half]);
    }
  }
  if (open) for (let j = Math.ceil((MOUTH[1] - WORLD.minZ) / V_CELL); j < V_H; j++) for (let k = Math.ceil((MOUTH[0] - V_BOX.minX) / V_CELL); k <= (MOUTH[2] - V_BOX.minX) / V_CELL; k++) {
    const x = V_BOX.minX + k * V_CELL, z = WORLD.minZ + j * V_CELL, e = open.near(x, z, R).d, d = open.inside(x, z) ? -Math.min(e, R) : e; if (d > R) continue;
    const o = j * V_W + k, b = best.get(o); if (!b || d < b[0]) best.set(o, [d, LAKE_Y + 0.08 - riseAt(x, z), 40]);
  }
  // Where the outline has corners, or its width changes from one station to the next, the distance leaps between two points of the grid: it is evened out with its neighbours, or the shore has teeth. A narrow branch would lose its bed that way: the narrower, the less.
  let far = new Map([...best].map(([o, [d]]) => [o, d])); for (let round = 0; round < 2; round++) far = new Map([...far].map(([o, d]) => { let s = d * 4, n = 4; for (const [q, w] of AROUND) { const v = far.get(o + q); if (v !== undefined) { s += v * w; n += w; } } const k = Math.max(0, Math.min(1, (best.get(o)![2] - 7) / 7)); return [o, d + (s / n - d) * k]; }));
  for (const [o, [, y, half]] of best) {
    if (near[o]! < 2.6) continue; const x = V_BOX.minX + (o % V_W) * V_CELL, z = WORLD.minZ + Math.floor(o / V_W) * V_CELL, d = far.get(o)! + winding(x, z) * Math.min(1, half / 13), LEAN = 0.13 + 0.12 * wave(x + 900, z, 34), STEEP = 0.45 + 0.7 * wave(x, z + 900, 26),  free = Math.min(1, (near[o]! - 2.6) / 4), was = h[o]!, at = y - 0.15 + Math.max(-FLAT, Math.min(FLAT, d)) * LEAN, wish = d < FLAT ? at : Math.max(at, Math.min(was, at + (d - FLAT) * STEEP)); // (one even slope through the level of the water, wider than a square of the grid to both sides; drawn a kerb's height higher, as everything here)
    h[o] = was + (wish - was) * free; tol[o] = Math.min(tol[o]!, Math.abs(d) < 9 ? 0.03 : 0.1);
  }
}

/** For rise.json: centimetres of height, decimetres of everything else, only where the line bends or the height or the width changes. */
export const packRivers = (all: readonly Station[][]): number[][] => all.map((r) => { const flat = r.map(([x, z, y, a, b]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(y * 100) / 100, Math.round((a + UNDER) * 10) / 10, Math.round((b + UNDER) * 10) / 10]), keep = new Set<number>([0, r.length - 1]); for (let i = 1, from = 0; i + 1 < flat.length; i++) { const a = flat[from]!, c = flat[i + 1]!, t = (i - from) / (i + 1 - from), off = (k: number) => Math.abs(flat[i]![k]! - (a[k]! + (c[k]! - a[k]!) * t)); if (off(0) > 0.5 || off(1) > 0.5 || off(2) > 0.04 || off(3) > 0.6 || off(4) > 0.6 || i - from > 5) { keep.add(i); from = i; } } return flat.filter((_, i) => keep.has(i)).flat(); });
