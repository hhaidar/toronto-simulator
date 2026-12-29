/**
 * Where plants grow: in the mulch around street trees, in the narrow strips that maps call grass and gardeners fill with shrubs and perennials,
 * along the walls of buildings, as hedges between lawns and car parks, in the flower beds of the parks, at the feet of trees, up old brick walls.
 * Worked out once from the map, always with the same result. Runs in a worker.
 */
import { north, northern } from '../shared/northern.ts';
import earcut from 'earcut';
import type { BuildingsFile, StreetsFile } from '../shared/city-types.ts';
import { Mask, Rand, boundsOf, hash2 } from '../sim/util.ts';
import type { PlantMesh } from '../models/plants/kit.ts';
import { STUFF } from '../models/plants/kit.ts';
import { AVENUE, BEDS, BENTWAY_BEDS, BENTWAY_SHRUBS, depthIn, KERBED, planterAt, SHRUBS, soilAt, TAKEN } from '../models/landmarks/beds.ts';
import { ROW1, ROW2, ROW3, ROW4 } from '../shared/bentway-ground.ts';
import { DOWNTOWN, downtown, EAST, NORTHERN, SHEET } from '../shared/sheets.ts';
import { POT, POTS } from '../models/landmarks/square-seats.ts';
import { WORLD, worldGrid } from '../shared/geo-ref.ts';
import { TUB, TUBS } from '../models/landmarks/front-street.ts';
import { grounded, type FencesFile } from './fences-types.ts';
import { DRAPES } from '../models/landmarks/campus-plan.ts';
import { OWN_IVY, UOFT_IVY } from '../models/landmarks/uoft-ivy.ts';
import { climb, climbLandmarks, drape, greenWalls, ivyMoved, type Stick } from './ivy.ts';
import { moreTrees } from './lawntrees.ts';
import { PLANTS } from '../models/plants/species.ts';
import { FrontGardens } from './front-gardens.ts';
import type { HomesFile } from './homes-types.ts';
import { landAt } from '../shared/land.ts';
import { LAWN } from '../models/landmarks/uoft-circle-plan.ts';
import { pintGarden } from '../shared/the-pint.ts';
import { conventionGarden } from '../shared/convention.ts';
import { meridianGarden } from '../shared/meridian.ts';
import { landBase, riseAt } from '../shared/rise.ts';

export const { cell: CELL, w: COLS, h: ROWS, x0: CX, z0: CZ } = worldGrid(24, 12);
/** A bed around a street tree, as src/world/ground.ts draws it: middle, half sizes along x and z, and the number that decides what lies in it. */
export interface TreeBed { x: number; z: number; hx: number; hz: number; seed: number }
/** Where lawns end, for blades that stand up (src/world/turf.ts): edges with the grass on their left, listed by blocks of 8 m, and a bit for every half metre. */
export interface Lawns { edges: Float32Array; starts: Uint32Array; items: Uint32Array; /** blocks in a row, rows, corner */ n: number; m: number; x0: number; z0: number; /** the bits, cells in a row, rows, corner */ mask: Uint32Array; mn: number; mm: number; mx: number; mz: number }
export interface Planted { /** 32 bytes each: x, y, z, yaw, size, height by width, seed, flower colour with its turn in the plane of a wall in the highest byte (0 = none, 128 = upright); sorted by cell */ plants: ArrayBuffer; kinds: Uint8Array; starts: Uint32Array; soil: { x: number; z: number; r: number; plant: number; mesh: PlantMesh; /** walled planters: seen from afar, and they cast shadows */ tall: boolean }[]; count: Record<string, number>; lawns: Lawns }

/** Height above the pavement at which two flower baskets hang on a street lamp, 0 = none there. Signs on lamps keep clear of them. */
export const basketAt = (x: number, z: number, kind: number): number => (hash2(Math.round(x / 150), Math.round(z / 110)) < (kind === 1 ? 0.7 : 0.16) ? (kind === 1 ? 3.02 : 3.9) : 0);

const K: Record<string, number> = Object.fromEntries(PLANTS.map((p, i) => [p.id, i])), G = 0.15;
const area = (r: readonly number[]) => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return a / 2; };
const round = (r: readonly number[]) => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += Math.hypot(r[j]! - r[i]!, r[j + 1]! - r[i + 1]!); } return a; };
/** Centre of its area. */
const middle = (r: readonly number[]): [number, number] => { let a = 0, x = 0, z = 0; const u = r[0]!, v = r[1]!; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n, c = (r[i]! - u) * (r[j + 1]! - v) - (r[j]! - u) * (r[i + 1]! - v); a += c; x += (r[i]! + r[j]! - 2 * u) * c; z += (r[i + 1]! + r[j + 1]! - 2 * v) * c; } return a ? [u + x / (3 * a), v + z / (3 * a)] : [u, v]; };
const within = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const zi = r[i + 1]!, zj = r[j + 1]!; if (zi > z !== zj > z && x < ((r[j]! - r[i]!) * (z - zi)) / (zj - zi) + r[i]!) c = !c; } return c; };
/** Distance from a point to a closed line. */
const rim = (r: readonly number[], x: number, z: number): number => { let b = 1e9; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n, ax = r[i]!, az = r[i + 1]!, dx = r[j]! - ax, dz = r[j + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = ax + dx * t - x, ez = az + dz * t - z, d = ex * ex + ez * ez; if (d < b) b = d; } return Math.sqrt(b); };
const smooth2 = (x: number, z: number, k: number): number => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash2(i + k * 57, j) * (1 - u) + hash2(i + 1 + k * 57, j) * u) * (1 - v) + (hash2(i + k * 57, j + 1) * (1 - u) + hash2(i + 1 + k * 57, j + 1) * u) * v; };
const rgb = (r: number, g: number, b: number): number => (Math.round(r * 255) | (Math.round(g * 255) << 8) | (Math.round(b * 255) << 16)) >>> 0;
/** Squares and traffic islands that carry raised beds with a stone rim: pavements whose middle lies in one of these boxes (x0, z0, x1, z1). */
const RAISED: [number, number, number, number][] = downtown([[-345, -1395, -285, -300]]);
/** Meadows between the paths of the Music Garden and on the dunes of HTO: x, z, radius, recipe, how full. */
const MEADOWS: [number, number, number, number, number][] = downtown([[-1378, 748, 20, 3, 0.8], [-1350, 747, 11, 0, 0.85], [-1262, 800, 7, 6, 0.8], [-905, 838, 6, 6, 0.75]]);
/** The wild western and southern slope of the hill in Canoe Landing Park, with shrubs in the long grass; planted last. */
const WILD: typeof MEADOWS = downtown([[-1511, 505, 7, 3, 0.4], [-1504.5, 521, 7.5, 0, 0.45], [-1509, 514, 6, 5, 0.3], [-1501, 535, 7, 5, 0.35], [-1484, 547.5, 5, 3, 0.4], [-1473, 545, 5, 5, 0.3]]);
/** Flower colours as gardeners buy them. */
const PAINT = { summer: [rgb(0.9, 0.34, 0.56), rgb(0.86, 0.12, 0.16), rgb(0.95, 0.95, 0.93), rgb(0.5, 0.27, 0.68), rgb(0.98, 0.62, 0.68), rgb(0.96, 0.78, 0.2)], lily: [rgb(0.96, 0.58, 0.14), rgb(0.97, 0.82, 0.25), rgb(0.78, 0.2, 0.14)], daisy: [rgb(0.96, 0.73, 0.12), rgb(0.8, 0.4, 0.62), rgb(0.95, 0.94, 0.9)], canna: [rgb(0.9, 0.16, 0.08), rgb(0.98, 0.52, 0.12), rgb(0.93, 0.32, 0.36), rgb(0.97, 0.8, 0.22)], vine: [rgb(0.37, 0.47, 0.16), rgb(0.41, 0.49, 0.2), rgb(0.3, 0.13, 0.24), rgb(0.44, 0.58, 0.36)], spike: [rgb(0.38, 0.29, 0.68), rgb(0.5, 0.42, 0.78), rgb(0.3, 0.3, 0.7)] };
/** What a gardener puts together: along the edge, in the middle, behind, and what closes the gaps. */
const RECIPES: { edge: string[]; mid: string[]; back: string[]; fill: string | null }[] = [
  { edge: ['sedum', 'spike'], mid: ['reed', 'daisy', 'reed'], back: ['reed'], fill: null }, { edge: ['annual', 'annual'], mid: ['box', 'annual', 'box'], back: ['box'], fill: 'annual' }, { edge: ['hosta', 'hostaPale'], mid: ['hosta', 'hydrangea', 'hostaPale'], back: ['hydrangea'], fill: 'carpet' },
  { edge: ['spike', 'daylily', 'sedum'], mid: ['daisy', 'daylily', 'fountain'], back: ['reed', 'spirea'], fill: null }, { edge: ['juniper', 'carpet'], mid: ['juniper', 'box', 'spirea'], back: ['spindle', 'dogwood'], fill: 'carpet' }, { edge: ['daylily', 'hosta'], mid: ['spirea', 'dogwood', 'spirea'], back: ['dogwood', 'spindle'], fill: 'carpet' }, { edge: ['fountain'], mid: ['fountain', 'daisy'], back: ['reed'], fill: null },
  { edge: ['fountain'], mid: ['reed', 'fountain', 'reed'], back: ['reed'], fill: 'tuft' },
];

class Garden {
  readonly f: number[] = []; readonly tint: number[] = []; readonly kinds: number[] = []; readonly R: Rand; readonly busy = new Mask(0.25); readonly soil: { ring: number[]; /** height of its rim */ stone?: number }[] = [];
  /** The middle of every footpath: nothing that one would have to climb over grows there. */ readonly way = new Mask(0.5);
  constructor(seed: number) { this.R = new Rand(seed ^ 0x6a7d); }
  put(kind: string, x: number, z: number, yaw: number, size = 1, high = 1, tint = 0xffffff, y = G): void { const own = this.R.next() * 7; if (y < 1.2 && this.way.at(x, z) && PLANTS[K[kind]!]!.high * size * high > 0.28 && !kind.startsWith('ivy')) return; this.f.push(x, y + landAt(x, z), z, yaw, size, high, own); this.tint.push(tint); this.kinds.push(K[kind]!); }
  colour(kind: string, x: number, z: number): number { const pick = (l: number[], k: number) => l[Math.floor(smooth2(x * 0.035, z * 0.035, k) * 0.999 * l.length + hash2(Math.round(x / 9), Math.round(z / 9)) * 1.6) % l.length]!; return kind === 'annual' ? pick(PAINT.summer, 3) : kind === 'daylily' ? pick(PAINT.lily, 5) : kind === 'daisy' ? pick(PAINT.daisy, 7) : kind === 'spike' ? pick(PAINT.spike, 9) : 0xffffff; }
  /** Takes the place of a plant unless something stands there. */
  free(x: number, z: number, r: number): boolean { const m = this.busy; if (m.at(x, z)) return false; for (let a = 0; a < 6; a++) if (m.at(x + Math.cos(a * 1.047) * r, z + Math.sin(a * 1.047) * r)) return false; return true; }
  block(x: number, z: number, r: number): void { const m = this.busy, i1 = Math.floor((x + r - m.x0) / m.cell), j1 = Math.floor((z + r - m.z0) / m.cell); for (let j = Math.floor((z - r - m.z0) / m.cell); j <= j1; j++) for (let i = Math.floor((x - r - m.x0) / m.cell); i <= i1; i++) { const dx = m.x0 + (i + 0.5) * m.cell - x, dz = m.z0 + (j + 0.5) * m.cell - z; if (dx * dx + dz * dz <= r * r) m.set(i, j); } }
  /** Fills an outline: a border of low plants, drifts of higher ones inside, gaps closed by ground cover. `depth` tells how far inside a point is. */
  fill(ring: readonly number[], recipe: number, depth: (x: number, z: number) => number, wide: number, full = 1, y: number | ((x: number, z: number) => number) = G): void {
    const R = this.R, C = RECIPES[recipe]!, [x0, z0, x1, z1] = boundsOf(ring), tall = Math.min(1.6, Math.max(0, wide / 2 - 0.35)), put = (kind: string, x: number, z: number, k = 1): void => { const p = PLANTS[K[kind]!]!, size = k * R.range(0.82, 1.12); this.put(kind, x, z, R.next() * 6.283, size, R.range(0.9, 1.12), this.colour(kind, x, z), typeof y === 'number' ? y : y(x, z)); this.block(x, z, p.wide * size * 0.36); };
    const pass = (gap: number, f: (x: number, z: number, d: number) => string | null, scale = 1): void => { for (let z = z0 + gap * 0.3; z < z1; z += gap * 0.87) for (let x = x0 + gap * (0.3 + 0.5 * (Math.round((z - z0) / (gap * 0.87)) & 1)); x < x1; x += gap) { const X = x + R.range(-0.16, 0.16) * gap, Z = z + R.range(-0.16, 0.16) * gap; if (!within(ring, X, Z)) continue; const d = depth(X, Z), kind = d > 0.14 ? f(X, Z, d) : null; if (!kind || R.next() > full) continue; const p = PLANTS[K[kind]!]!; if (d < p.wide * 0.3 * scale || !this.free(X, Z, p.wide * 0.3 * scale)) continue; put(kind, X, Z, scale); } };
    const some = (l: string[], x: number, z: number, k: number) => l[Math.min(l.length - 1, Math.floor(smooth2(x * 0.42, z * 0.42, k) * l.length))]!;
    if (tall > 0.5) pass(1.15, (x, z, d) => (d > tall * 0.72 ? some(C.back, x, z, 1) : null)); pass(0.72, (x, z, d) => (d > 0.42 ? some(C.mid, x, z, 2) : null), wide < 1.3 ? 0.75 : 1); pass(0.46, (x, z, d) => (d < 0.62 ? some(C.edge, x, z, 3) : null), 0.85); if (C.fill) pass(0.42, () => C.fill, 0.9);
  }
}

export const plant = (s: StreetsFile, b: BuildingsFile, beds: readonly TreeBed[], seed: number, fences: FencesFile | null = null, homes: HomesFile | null = null): Planted => lookRound(s, b, seed, fences, homes)(beds);
/** All of it that can be done before the ground is there: what stands where. The rest needs the beds around the street trees and the height of the land (`setLand`). */
export function lookRound(s: StreetsFile, b: BuildingsFile, seed: number, fences: FencesFile | null = null, homes: HomesFile | null = null): (beds: readonly TreeBed[]) => Planted {
  const yard = s.yards?.grass ?? [], front = homes && new FrontGardens(homes, [...s.grass, ...yard]); moreTrees(s, b); const g = new Garden(seed), R = g.R, grass = new Mask(0.5), lots = new Mask(1), solid = new Mask(0.5), paths = new Mask(0.5); for (const p of [...s.grass, ...yard]) grass.fill(p); for (const p of s.lot) lots.fill(p); for (const q of b.buildings) if (q.y0 < 2.1) solid.fill({ outer: q.outer });
  for (const e of s.walkEdges) { const a = s.walkNodes[e.a]!, c = s.walkNodes[e.b]!, L = Math.hypot(c.x - a.x, c.z - a.z) || 1e-3, ux = (c.x - a.x) / L, uz = (c.z - a.z) / L, m = g.way; for (let d = 0; d <= L; d += 0.25) for (let o = -0.6; o <= 0.6; o += 0.3) m.set(Math.floor((a.x + ux * d - uz * o - m.x0) / m.cell), Math.floor((a.z + uz * d + ux * o - m.z0) / m.cell)); }
  for (const e of s.walkEdges) { const a = s.walkNodes[e.a]!, c = s.walkNodes[e.b]!, L = Math.hypot(c.x - a.x, c.z - a.z), h = Math.max(0.6, (e.width ?? 1.6) / 2); for (let d = 0; d <= L; d += 0.5) for (let o = -h; o <= h; o += 0.5) { const x = a.x + ((c.x - a.x) * d) / (L || 1) - ((c.z - a.z) / (L || 1)) * o, z = a.z + ((c.z - a.z) * d) / (L || 1) + ((c.x - a.x) / (L || 1)) * o; paths.set(Math.floor((x - paths.x0) / paths.cell), Math.floor((z - paths.z0) / paths.cell)); } }
  for (const [x, z] of s.trees) g.block(x, z, 0.32); for (const [, x, z] of s.furniture) g.block(x, z, 0.45); for (const [x, z] of s.lamps) g.block(x, z, 0.3); for (const [x, z] of s.signals) g.block(x, z, 0.4); for (const [x, z, r, foot] of s.pillars ?? []) if (foot < 1) g.block(x, z, r + 0.2);
  const fenced = [...(fences?.runs ?? []).filter(grounded).map((q) => [q[2]!, q[4]!, q[5]!, q[7]!] as const), ...(fences?.solids ?? []).map((q) => [q[2]!, q[3]!, q[4]!, q[5]!] as const)]; for (const [x0, z0, x1, z1] of fenced) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.3)); for (let i = 0; i <= n; i++) g.block(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.2); }
  const shade = new Mask(2); for (const [x, z, , crown] of s.trees) for (let a = 0; a < 6.3; a += 0.8) for (let q = 0; q < crown; q += 1.6) shade.set(Math.floor((x + Math.cos(a) * q - shade.x0) / 2), Math.floor((z + Math.sin(a) * q - shade.z0) / 2));
  const taste = (x: number, z: number): number => { const dark = shade.at(x, z), h = hash2(Math.round(x / 46), Math.round(z / 46)); return dark ? [2, 2, 5, 4, 1][Math.floor(h * 5)]! : [0, 1, 3, 6, 4, 3, 0][Math.floor(h * 7)]!; };

  return (beds) => {
  // around street trees: a street has one gardener, so neighbours look alike
  for (const t of beds) {
    if (t.seed >= 0.58 || front?.hasBed(t.x, t.z) || planterAt(t.x, t.z)) continue; const h = hash2(Math.round(t.x / 70 + t.z / 190), Math.round(t.z / 70 - t.x / 190)), own = hash2(Math.round(t.x * 7), Math.round(t.z * 7)); if (h < 0.16 || own < 0.1) { if (own < 0.6) for (let k = 0; k < 4; k++) g.put('tuft', t.x + R.range(-t.hx, t.hx) * 0.75, t.z + R.range(-t.hz, t.hz) * 0.75, R.next() * 6.28, R.range(0.6, 1)); continue; }
    const kind = h < 0.32 ? 'hosta' : h < 0.4 ? 'hostaPale' : h < 0.56 ? 'annual' : h < 0.66 ? 'daylily' : h < 0.8 ? 'carpet' : h < 0.87 ? 'sedum' : h < 0.94 ? 'fountain' : 'spike', p = PLANTS[K[kind]!]!, size = kind === 'fountain' ? 0.55 : kind === 'daylily' ? 0.75 : kind === 'hosta' || kind === 'hostaPale' ? 0.8 : 0.9, w = p.wide * size, ix = t.hx - 0.08 - w * 0.42, iz = t.hz - 0.08 - w * 0.42, nx = Math.max(2, Math.round((2 * ix) / (w * 0.92)) + 1), nz = Math.max(2, Math.round((2 * iz) / (w * 0.92)) + 1);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = t.x + (nx > 1 ? -ix + (2 * ix * i) / (nx - 1) : 0) + R.range(-0.04, 0.04), z = t.z + (nz > 1 ? -iz + (2 * iz * j) / (nz - 1) : 0) + R.range(-0.04, 0.04); if (Math.hypot(x - t.x, z - t.z) < 0.2 + w * 0.22 || R.next() < 0.07) continue; g.put(kind, x, z, R.next() * 6.283, size * R.range(0.82, 1.08), R.range(0.88, 1.1), g.colour(kind, x, z)); }
  }
  // strips and small patches; on a slope they stay lawn, the earth of a bed is a flat sheet
  const slopes = (r: readonly number[]): boolean => r.some((x, i) => !(i & 1) && Math.abs(landAt(x, r[i + 1]!)) > 0.03);
  const mown = new Mask(0.5), lines: number[] = [], border = (r: readonly number[], hole = false): void => { const back = area(r) > 0 === hole; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; if (back) lines.push(r[j]!, r[j + 1]!, r[i]!, r[i + 1]!); else lines.push(r[i]!, r[i + 1]!, r[j]!, r[j + 1]!); } }, lawn = (p: StreetsFile['grass'][number]): void => { mown.fill(p); border(p.outer); for (const h of p.holes ?? []) border(h, true); };
  for (const p of s.grass) {
    const r = p.outer, a = Math.abs(area(r)), wide = (2 * a) / round(r), [x0, z0, x1, z1] = boundsOf(r); if (planterAt(...middle(r))) continue; // (its wall and what grows in it come below)
    if (a < 1.2 || a > 260 || (a > 60 && wide > 1.9) || wide < 0.28 || slopes(r) || RAISED.some((q) => x0 > q[0] && z0 > q[1] && x1 < q[2] && z1 < q[3])) { lawn(p); continue; } let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]! / (r.length / 2); z += r[i + 1]! / (r.length / 2); } if (hash2(Math.round(x), Math.round(z)) < 0.14 || front?.mows(p)) { lawn(p); continue; }
    g.soil.push({ ring: r }); g.fill(r, taste(x, z), (X, Z) => rim(r, X, Z), wide * 2);
  }
  for (const p of yard) lawn(p); // gardens and yards are mown, however small
  // along walls that look onto a lawn
  const dug = new Mask(0.5), holes: number[][] = [], cut = (ring: number[]): void => { holes.push(ring); dug.fill({ outer: ring }); border(ring, true); }, dig = (ring: number[]): void => { if (!slopes(ring)) g.soil.push({ ring }); cut(ring); };
  for (const p of [...(s.yards?.sand ?? []), ...(s.yards?.gravel ?? [])]) if (p.outer.some((x, i) => !(i & 1) && mown.at(x, p.outer[i + 1]!))) cut(p.outer); // playgrounds and dog runs inside a park
  front?.plant(g, grass, dig, cut, rim);
  for (const q of b.buildings) {
    if (q.y0 > 0.5 || q.y1 < 3 || hash2(q.seed, 17) < 0.3) continue; const r = q.outer, ccw = area(r) > 0 ? 1 : -1, n = r.length / 2, recipe = taste(r[0]!, r[1]!);
    for (let i = 0; i < n; i++) { if (q.frontage.includes(i)) continue; const j = (i + 1) % n, ax = r[i * 2]!, az = r[i * 2 + 1]!, dx = r[j * 2]! - ax, dz = r[j * 2 + 1]! - az, L = Math.hypot(dx, dz); if (L < 4) continue; const ux = dx / L, uz = dz / L, nx = uz * ccw, nz = -ux * ccw, deep = 1.25 + 0.7 * hash2(q.seed + i, 3); let from = -1;
      const ok = (d: number) => [0.3, deep * 0.55, deep + 0.35].every((o) => { const x = ax + ux * d + nx * o, z = az + uz * d + nz * o; return grass.at(x, z) && !solid.at(x, z) && !paths.at(x, z) && !front?.covers(x, z); });
      for (let d = 0.6; d <= L; d += 0.5) { const good = d < L - 0.6 && ok(d); if (good && from < 0) from = d; if (!good && from >= 0) { const to = d - 0.6, len = to - from; if (len > 2.4) { const P = (e: number, o: number) => [ax + ux * e + nx * o, az + uz * e + nz * o], ring = [...P(from, 0.03), ...P(to, 0.03), ...P(to, deep), ...P(from, deep)]; if (area(ring) < 0) { const t = [ring[6]!, ring[7]!, ring[4]!, ring[5]!, ring[2]!, ring[3]!, ring[0]!, ring[1]!]; ring.splice(0, 8, ...t); } dig(ring); g.fill(ring, recipe, (X, Z) => { const o = (X - ax) * nx + (Z - az) * nz, e = (X - ax) * ux + (Z - az) * uz; return Math.min(deep - o, e - from + 0.05, to - e + 0.05); }, deep * 2); } from = -1; } }
    }
  }
  // raised beds on the islands of the wide avenues
  for (const r of TAKEN) paths.fill({ outer: r });
  for (const l of [s.sidewalk, s.plaza]) for (const p of l) {
    const [x0, z0, x1, z1] = boundsOf(p.outer), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = Math.abs(area(p.outer)), wide = (2 * a) / round(p.outer); if (a < 110 || wide < 3 || wide > 17 || x1 - x0 > 60 || !RAISED.some((q) => cx > q[0] && cz > q[1] && cx < q[2] && cz < q[3])) continue;
    // cut into lengths of 9 to 15 m along the island, between the lines people walk on, with room to pass around each
    const span = (y: number): [number, number] | null => { let lo = 1e9, hi = -1e9; for (let x = x0; x <= x1; x += 0.2) if (within(p.outer, x, y)) { lo = Math.min(lo, x); hi = Math.max(hi, x); } const w = hi - lo, m = Math.min(w * 0.24, 1.7), mid = (lo + hi) / 2; if (w < 2.6 || paths.at(mid, y)) return null; let a = mid, b = mid; while (a - 0.25 > lo + m && !paths.at(a - 0.55, y)) a -= 0.25; while (b + 0.25 < hi - m && !paths.at(b + 0.55, y)) b += 0.25; return b - a > 1.5 ? [a, b] : null; };
    for (let z = z0 + 2.4; z < z1 - 5; ) { const to = Math.min(z1 - 2.2, z + R.range(9, 15)); if (to - z < 4) break; const u = span(z), v = span(to); let good = !!u && !!v; if (u && v) for (let t = 0.1; t < 0.95 && good; t += 0.1) { const q = span(z + (to - z) * t); if (!q) { good = false; break; } const l = Math.max(0, q[0] - (u[0] + (v[0] - u[0]) * t)), h = Math.max(0, u[1] + (v[1] - u[1]) * t - q[1]); u[0] += l; v[0] += l; u[1] -= h; v[1] -= h; } if (u && v && good && Math.min(u[1] - u[0], v[1] - v[0]) > 1.4) {
      const ring = [u[0], z, u[1], z, v[1], to, v[0], to], recipe = [1, 3, 1, 0, 3][Math.floor(hash2(Math.round(z / 34), Math.round(cx)) * 5)]!; if (area(ring) < 0) ring.splice(0, 8, ring[6]!, ring[7]!, ring[4]!, ring[5]!, ring[2]!, ring[3]!, ring[0]!, ring[1]!); g.soil.push({ ring, stone: KERBED }); if (mown.at((u[0] + v[1]) / 2, (z + to) / 2)) cut(ring); g.fill(ring, recipe, (X, Z) => rim(ring, X, Z) - 0.1, Math.min(u[1] - u[0], v[1] - v[0]), 1, G + 0.1); z = to + R.range(2.2, 3.6);
    } else z += 3; }
  }
  // meadows
  const meadow = (list: typeof MEADOWS): void => { for (const [mx, mz, mr, recipe, full] of list) { const ring: number[] = []; for (let i = 0; i < 28; i++) ring.push(mx + Math.cos(i * 0.2244) * mr, mz + Math.sin(i * 0.2244) * mr); const free = (x: number, z: number) => mown.at(x, z) && !dug.at(x, z) && !paths.at(x, z); g.fill(ring, recipe, (X, Z) => ([[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, b]) => free(X + a!, Z + b!)) ? (free(X + 0.9, Z) && free(X - 0.9, Z) && free(X, Z + 0.9) && free(X, Z - 0.9) ? 1.2 : 0.5) : 0), 3, full); } }; meadow(MEADOWS);
  // slopes and raised beds that landmarks bring along, with their own soil
  for (const q of BEDS) { const depth = depthIn(q); for (const f of q.soil) g.fill(f.flatMap((p) => [p[0], p[2]]), q.recipe, depth, 3, q.full, (x, z) => soilAt(q, x, z) ?? f[0]![1]); }
  // the red pots of Yonge–Dundas Square: geraniums round the foot of a small tree
  for (const [x, z] of POTS) for (let k = 0; k < 7; k++) { const a = k * 0.898 + x + z; g.put('annual', x + Math.cos(a) * POT.r * 0.66, z + Math.sin(a) * POT.r * 0.66, R.next() * 6.283, R.range(0.8, 0.98), R.range(0.95, 1.15), [PAINT.summer[1]!, PAINT.canna[1]!, PAINT.summer[5]!][k % 3]!, POT.soil); }
  // the black tubs of Front Street: tall grass in the middle, red flowers round it, pale green vines over the rim
  for (const [x, z] of TUBS) { g.put('fountain', x, z, R.next() * 6.283, R.range(0.62, 0.74), 1, PAINT.vine[2]!, TUB.soil); for (let k = 0; k < 5; k++) { const a = k * 1.2566 + x; g.put('annual', x + Math.cos(a) * TUB.r * 0.62, z + Math.sin(a) * TUB.r * 0.62, R.next() * 6.283, R.range(0.7, 0.84), R.range(0.93, 1.07), [PAINT.summer[1]!, PAINT.canna[0]!][k & 1]!, TUB.soil); g.put('trail', x - Math.sin(a + 0.6) * TUB.r, z - Math.cos(a + 0.6) * TUB.r, a + 0.6, 1, 1, PAINT.vine[0]!, TUB.soil + 0.1); } }
  // ovals of summer flowers in the larger lawns, where people pass
  const walk = new Mask(0.5); for (const l of [s.sidewalk, s.plaza]) for (const p of l) walk.fill(p); const ovals: [number, number][] = [];
  for (const p of s.grass) {
    const r = p.outer, a = area(r), size = Math.abs(a); if (size < 320 || size > 60000 || (NORTHERN && within(r, ...north(LAWN[0], LAWN[1])))) continue; const sg = a > 0 ? 1 : -1, n = r.length / 2, spots: [number, number, number, number][] = []; let want = Math.min(5, Math.round(size / 1500 + 0.5)), walked = 5;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = r[i * 2]!, az = r[i * 2 + 1]!, dx = r[j * 2]! - ax, dz = r[j * 2 + 1]! - az, L = Math.hypot(dx, dz) || 1; for (; walked < L; walked += 4) { const x = ax + (dx * walked) / L, z = az + (dz * walked) / L, nx = (-dz / L) * sg, nz = (dx / L) * sg; if (walk.at(x - nx * 1.3, z - nz * 1.3) && !lots.at(x - nx * 1.3, z - nz * 1.3)) spots.push([x + nx * 2.5, z + nz * 2.5, dx / L, dz / L]); } walked -= L; }
    spots.sort((u, v) => hash2(Math.round(u[0] * 3), Math.round(u[1] * 3)) - hash2(Math.round(v[0] * 3), Math.round(v[1] * 3)));
    for (const [x, z, ux, uz] of spots) { if (want < 1) break; const k = hash2(Math.round(x), Math.round(z)), A = 2 + 0.9 * k, B = 1.05 + 0.3 * k; if (ovals.some(([u, v]) => Math.hypot(u - x, v - z) < 17)) continue; const at = (e: number, t: number): [number, number] => [x + ux * Math.cos(t) * A * e - uz * Math.sin(t) * B * e, z + uz * Math.cos(t) * A * e + ux * Math.sin(t) * B * e]; let ok = true; for (let t = 0; t < 6.28 && ok; t += 0.35) for (const e of [0.1, 0.55, 1, 1.3]) { const [X, Z] = at(e, t); if (!mown.at(X, Z) || dug.at(X, Z) || paths.at(X, Z) || solid.at(X, Z) || g.busy.at(X, Z) || Math.abs(landAt(X, Z)) > 0.03) { ok = false; break; } } if (!ok) continue;
      const ring: number[] = []; for (let i = 0; i < 26; i++) ring.push(...at(1, (i / 26) * 6.2832 * (sg > 0 ? 1 : 1))); if (area(ring) < 0) { const t: number[] = []; for (let i = 50; i >= 0; i -= 2) t.push(ring[i]!, ring[i + 1]!); ring.splice(0, 52, ...t); } dig(ring); g.block(x, z, A + 0.3); ovals.push([x, z]); want--; const c = Math.floor(k * 36), one = PAINT.summer[c % 6]!, two = PAINT.summer[(c + 1 + (c % 4)) % 6]!, tall = ['urn', 'fountain', 'urn', 'spike'][c % 4]!;
      for (const [inset, kind, tint, gap] of [[0.26, 'annual', one, 0.4], [0.66, c % 3 ? 'annual' : 'spike', c % 3 ? two : PAINT.spike[c % 3]!, 0.43]] as [number, string, number, number][]) { const e = 1 - inset / B, E = 1 - inset / A, m = Math.round((3.1416 * (A * E + B * e)) / gap); for (let i = 0; i < m; i++) { const t = (i / m) * 6.2832, X = x + ux * Math.cos(t) * A * E - uz * Math.sin(t) * B * e, Z = z + uz * Math.cos(t) * A * E + ux * Math.sin(t) * B * e; g.put(kind, X, Z, R.next() * 6.28, R.range(0.84, 0.98), R.range(0.92, 1.08), tint, G + 0.04); } }
      for (const o of [-1, 0, 1]) g.put(tall, x + ux * o * (A - 1.05), z + uz * o * (A - 1.05), R.next() * 6.28, (o ? 0.8 : 0.95) * (tall === 'fountain' ? 0.8 : 1), 1, tall === 'urn' ? PAINT.canna[c % 4]! : PAINT.spike[c % 3]!, G + 0.04); }
  }
  // hedges where a lawn ends at a car park
  for (const p of s.grass) {
    const r = p.outer, a = Math.abs(area(r)); if (a < 150 || a > 60000) continue; const ccw = area(r) > 0 ? 1 : -1, kind = hash2(Math.round(r[0]!), Math.round(r[1]!)) < 0.5 ? 'yew' : 'privet', n = r.length / 2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = r[i * 2]!, az = r[i * 2 + 1]!, dx = r[j * 2]! - ax, dz = r[j * 2 + 1]! - az, L = Math.hypot(dx, dz); if (L < 5 || L > 400) continue; const ux = dx / L, uz = dz / L, nx = -uz * ccw, nz = ux * ccw, high = 0.85 + 0.35 * hash2(i, Math.round(ax)); for (let d = 0.7; d < L - 0.7; d += 1) { const x = ax + ux * d + nx * 0.55, z = az + uz * d + nz * 0.55; if (!lots.at(ax + ux * d - nx * 1.4, az + uz * d - nz * 1.4) || paths.at(x, z) || !grass.at(x, z) || !g.free(x, z, 0.3) || solid.at(x, z)) continue; g.put(kind, x, z, Math.atan2(-uz, ux) + (R.next() < 0.5 ? Math.PI : 0), 1.02, high * R.range(0.985, 1.015)); g.block(x, z, 0.45); } }
  }
  // hedges of the map, clipped, in pieces of a metre
  for (const [x0, z0, x1, z1] of (fences?.hedges ?? []) as [number, number, number, number][]) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L)), ux = (x1 - x0) / (L || 1), uz = (z1 - z0) / (L || 1), h = hash2(Math.round(x0 / 40), Math.round(z0 / 40)), kind = h < 0.5 ? 'yew' : 'privet'; for (let i = 0; i < n; i++) { const d = ((i + 0.5) * L) / n, x = x0 + ux * d, z = z0 + uz * d; if (paths.at(x, z) || solid.at(x, z)) continue; g.put(kind, x, z, Math.atan2(-uz, ux) + (R.next() < 0.5 ? Math.PI : 0), Math.max(0.6, L / n) * 1.02, (0.9 + 0.25 * h) * R.range(0.985, 1.015)); g.block(x, z, 0.45); } }
  const stick: Stick = (kind, x, y, z, yaw, size, turn) => g.put(kind, x, z, yaw, size, 1, (((Math.max(1, Math.min(255, Math.round((turn / Math.PI) * 127) + 128)) << 24) >>> 0) + 0xffffff) >>> 0, G + y);
  climb(b, solid, R, stick); greenWalls(new Rand(9157), stick); drape(DRAPES, stick); climbLandmarks([...northern(UOFT_IVY, ivyMoved), ...(SHEET.id === 'city' || EAST ? OWN_IVY : [])], stick);
  // tubs on the squares, baskets under the old lamps: neighbours carry the same colours
  for (const [id, x, z, yaw] of s.furniture) if (id === 'planter') { const block = Math.floor(hash2(Math.round(x / 75), Math.round(z / 75)) * 64), c = Math.cos(yaw), n = Math.sin(yaw), at = (kind: string, u: number, v: number, turn: number, size: number, tint: number, y = 0.5): void => g.put(kind, x + c * u + n * v, z - n * u + c * v, yaw + turn, size, R.range(0.93, 1.07), tint, G + y), one = PAINT.summer[block % 6]!, two = PAINT.summer[(block * 5 + 2) % 6]!, vine = PAINT.vine[(block >> 2) % 4]!;
    at('urn', 0, 0, R.next() * 6.283, R.range(0.88, 1.05), PAINT.canna[(block >> 1) % 4]!); for (let k = 0; k < 4; k++) { const a = k * 1.5708; at('annual', Math.sin(a + 0.785) * 0.42, Math.cos(a + 0.785) * 0.42, R.next() * 6.283, R.range(0.72, 0.84), k & 1 ? one : two); at('trail', -Math.sin(a) * 0.58, -Math.cos(a) * 0.58, a, 1, vine, 0.56); } }
  for (const [x, z, yaw, kind] of s.lamps) { const y = basketAt(x, z, kind); if (y) g.put('basket', x, z, yaw, R.range(0.94, 1.06), 1, PAINT.summer[Math.floor(hash2(Math.round(x / 150), Math.round(z / 110)) * 977) % 6]!, G + y); }
  // weeds along walls that nobody looks after
  for (const q of b.buildings) { if (q.y0 > 0.5 || hash2(q.seed, 61) > 0.6) continue; const r = q.outer, ccw = area(r) > 0 ? 1 : -1, n = r.length / 2; for (let i = 0; i < n; i++) { if (q.frontage.includes(i)) continue; const j = (i + 1) % n, ax = r[i * 2]!, az = r[i * 2 + 1]!, dx = r[j * 2]! - ax, dz = r[j * 2 + 1]! - az, L = Math.hypot(dx, dz); if (L < 3) continue; const nx = (dz / L) * ccw, nz = (-dx / L) * ccw; for (let d = R.range(0.3, 5); d < L - 0.2; d += R.next() < 0.45 ? R.range(0.18, 0.5) : R.range(4, 17)) { const x = ax + (dx * d) / L + nx * 0.05, z = az + (dz * d) / L + nz * 0.05; if (solid.at(x + nx * 0.7, z + nz * 0.7) || grass.at(x + nx * 0.4, z + nz * 0.4)) continue; g.put('tuft', x, z, R.next() * 6.28, R.range(0.3, 0.8), R.range(0.8, 1.3)); } } }
  // where the mower does not reach: around trunks, posts and legs that stand on a lawn
  const feet: [number, number, number][] = [...s.trees.map((t) => [t[0], t[1], 0.02 + t[2] * 0.0165] as [number, number, number]), ...s.lamps.map((l) => [l[0], l[1], 0.12] as [number, number, number]), ...s.furniture.filter((f) => ['bench', 'bin', 'park_lamp', 'street_sign_pole', 'traffic_post', 'subway_pole', 'hydrant', 'utility_box', 'picnic_table'].includes(f[0])).map((f) => [f[1], f[2], f[0] === 'bench' || f[0] === 'picnic_table' ? 0.5 : 0.24] as [number, number, number])];
  for (const [x, z, r] of feet) if (grass.at(x, z) && grass.at(x + 0.8, z) && grass.at(x - 0.8, z)) for (let k = 0, n = Math.max(4, Math.round(r * 26)); k < n; k++) { if (R.next() < 0.22) continue; const a = (k / n) * 6.283 + R.range(-0.3, 0.3), q = r + R.range(0.02, 0.1); g.put('tuft', x + Math.cos(a) * q, z + Math.sin(a) * q, R.next() * 6.283, R.range(0.55, 1.05)); }

  // and along the foot of fences, on asphalt only here and there
  for (const [x0, z0, x1, z1] of fenced) { const L = Math.hypot(x1 - x0, z1 - z0); for (let d = R.range(0.1, 2); d < L - 0.1; ) { const x = x0 + ((x1 - x0) * d) / L + R.range(-0.09, 0.09), z = z0 + ((z1 - z0) * d) / L + R.range(-0.09, 0.09), lawn = grass.at(x, z); if (!paths.at(x, z) && !solid.at(x, z)) g.put('tuft', x, z, R.next() * 6.283, lawn ? R.range(0.6, 1.2) : R.range(0.35, 0.9), R.range(0.85, 1.35)); d += lawn ? R.range(0.3, 1) : R.next() < 0.5 ? R.range(0.2, 0.7) : R.range(3, 14); } }

  // shrubs that landmarks set one by one; last, so that nothing else in town moves
  for (const [kind, x, y, z, yaw, size] of SHRUBS) g.put(kind, x, z, yaw, size, 0.97 + 0.06 * hash2(Math.round(x * 10), Math.round(z * 10)), 0xffffff, y);
  meadow(WILD);
  if (DOWNTOWN) for (const [kind, x, y, z, yaw, size, high, tint] of [...pintGarden(), ...conventionGarden(), ...meridianGarden(riseAt, landBase() === null)]) g.put(kind, x, z, yaw, size, high, tint, y);

  // the planters in the middle of University Avenue
  for (const { ring, high, recipe } of AVENUE) { const wall = high > KERBED ? 0.24 : 0.1; g.soil.push({ ring, stone: high }); g.fill(ring, recipe, (X, Z) => rim(ring, X, Z) - wall, 2.2, 1, G + high - (high > KERBED ? 0.09 : 0.05)); }

  // below the Gardiner, round its pillars
  if (DOWNTOWN) { for (const p of [...ROW1, ...ROW2, ...ROW3, ...ROW4]) g.block(p[0], p[1], 0.95); for (const q of BENTWAY_BEDS) { const depth = depthIn(q); for (const f of q.soil) g.fill(f.flatMap((p) => [p[0], p[2]]), q.recipe, depth, 3, q.full, f[0]![1]); } for (const [kind, x, y, z, yaw, size] of BENTWAY_SHRUBS) g.put(kind, x, z, yaw, size, 1, 0xffffff, y); }

  // sorted by cell and kind
  const n = g.kinds.length, cell = new Uint32Array(n), order = new Uint32Array(n), starts = new Uint32Array(COLS * ROWS + 1), count: Record<string, number> = {}; for (let i = 0; i < n; i++) { const c = Math.max(0, Math.min(COLS - 1, Math.floor((g.f[i * 7]! - CX) / CELL))) + COLS * Math.max(0, Math.min(ROWS - 1, Math.floor((g.f[i * 7 + 2]! - CZ) / CELL))); cell[i] = c; starts[c + 1]!++; const id = PLANTS[g.kinds[i]!]!.id; count[id] = (count[id] ?? 0) + 1; } for (let c = 0; c < COLS * ROWS; c++) starts[c + 1]! += starts[c]!;
  { const N = PLANTS.length, at = new Uint32Array(COLS * ROWS * N + 1); for (let i = 0; i < n; i++) at[cell[i]! * N + g.kinds[i]! + 1]!++; for (let c = 1; c < at.length; c++) at[c]! += at[c - 1]!; for (let i = 0; i < n; i++) order[at[cell[i]! * N + g.kinds[i]!]!++] = i; } const soil = sheets(g.soil), total = n + soil.length, plants = new ArrayBuffer(total * 32), F = new Float32Array(plants), U = new Uint32Array(plants), kinds = new Uint8Array(n); for (let i = 0; i < n; i++) { const q = order[i]!; for (let k = 0; k < 7; k++) F[i * 8 + k] = g.f[q * 7 + k]!; U[i * 8 + 7] = g.tint[q]!; kinds[i] = g.kinds[q]!; }
  soil.forEach((q, i) => { F.set([q.x, 0, q.z, 0, 1, 1, 1], (n + i) * 8); q.plant = n + i; }); for (let i = 0; i < mown.bits.length; i++) mown.bits[i] = mown.bits[i]! & ~dug.bits[i]!; return { plants, kinds, starts, soil, count, lawns: { ...blocks(front ? front.trim(lines, holes) : lines), mask: mown.bits, mn: mown.n, mm: mown.h, mx: mown.x0, mz: mown.z0 } };
  };
}

/** Sorts edges into blocks of 8 m, each with all that come within 80 cm of it. */
function blocks(lines: number[]): Omit<Lawns, 'mask' | 'mn' | 'mm' | 'mx' | 'mz'> {
  const B = 8, x0 = Math.floor(WORLD.minX / B - 5) * B, z0 = Math.floor(WORLD.minZ / B - 5) * B, n = Math.ceil((WORLD.maxX + 84 - x0) / B), m = Math.ceil((WORLD.maxZ + 84 - z0) / B), at: number[] = [], who: number[] = [], edges = Float32Array.from(lines), clamp = (v: number, most: number) => Math.max(0, Math.min(most - 1, v)); for (let e = 0; e < lines.length / 4; e++) {
    const ax = lines[e * 4]!, az = lines[e * 4 + 1]!, dx = lines[e * 4 + 2]! - ax, dz = lines[e * 4 + 3]! - az, l = dx * dx + dz * dz; if (l < 1e-6) continue; const i0 = clamp(Math.floor((Math.min(ax, ax + dx) - 0.8 - x0) / B), n), i1 = clamp(Math.floor((Math.max(ax, ax + dx) + 0.8 - x0) / B), n), j0 = clamp(Math.floor((Math.min(az, az + dz) - 0.8 - z0) / B), m), j1 = clamp(Math.floor((Math.max(az, az + dz) + 0.8 - z0) / B), m);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + (i + 0.5) * B - ax, z = z0 + (j + 0.5) * B - az, t = Math.max(0, Math.min(1, (x * dx + z * dz) / l)); if (Math.hypot(x - dx * t, z - dz * t) < 6.5) { at.push(j * n + i); who.push(e); } }
  }
  const starts = new Uint32Array(n * m + 1), items = new Uint32Array(at.length); for (const c of at) starts[c + 1]!++; for (let c = 0; c < n * m; c++) starts[c + 1]! += starts[c]!; const next = starts.slice(); at.forEach((c, k) => { items[next[c]!++] = who[k]!; }); return { edges, starts, items, n, m, x0, z0 };
}

/** What src/world/flora.ts draws. */
export type Beds = Pick<Planted, 'plants' | 'kinds' | 'starts' | 'soil'>;
/**
 * The planters in the middle of University Avenue without anything in them, for whoever has no plants (phones save the memory). Their walls are solid in any case
 * (models/landmarks/university-avenue.ts), and nobody should run into something that is not drawn. Takes no time, so it needs no worker.
 */
export function emptyPlanters(): Beds {
  const soil = sheets(AVENUE.map(({ ring, high }) => ({ ring, stone: high }))), plants = new ArrayBuffer(soil.length * 32), F = new Float32Array(plants); soil.forEach((q, i) => { F.set([q.x, 0, q.z, 0, 1, 1, 1], i * 8); q.plant = i; });
  return { plants, kinds: new Uint8Array(0), starts: new Uint32Array(COLS * ROWS + 1), soil };
}

/** Beds as raised sheets of earth with a sloping rim, gathered in tiles of 200 m. */
function sheets(beds: { ring: number[]; stone?: number }[]): Planted['soil'] {
  const T = 200, by = new Map<string, { ring: number[]; stone?: number }[]>(); let S: number[] = []; for (const b of beds) { const k = `${Math.floor(b.ring[0]! / T)},${Math.floor(b.ring[1]! / T)},${(b.stone ?? 0) > KERBED ? 1 : 0}`, l = by.get(k); if (l) l.push(b); else by.set(k, [b]); } const out: Planted['soil'] = [];
  const flush = (ox: number, oz: number, P: number[], N: number[], I: number[], tall: boolean): void => { const n = P.length / 3; if (!n) return; const data = new ArrayBuffer(n * 24), f = new Float32Array(data), i8 = new Int8Array(data), u8 = new Uint8Array(data); let r = 0; for (let i = 0; i < n; i++) { f.set([P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!], i * 6); r = Math.max(r, Math.hypot(P[i * 3]!, P[i * 3 + 2]!)); const o = i * 24; for (let e = 0; e < 3; e++) i8[o + 12 + e] = Math.round(N[i * 3 + e]! * 127); u8.set([128, 128, 128, S[i]!, 0, 0, 235, 0], o + 16); } out.push({ x: ox, z: oz, r, plant: 0, tall, mesh: { data, n, idx: Uint16Array.from(I), tris: I.length / 3 } }); };
  for (const [k, l] of by) {
    const [i, j, high] = k.split(',').map(Number), tall = high === 1, ox = (i! + 0.5) * T, oz = (j! + 0.5) * T; let P: number[] = [], N: number[] = [], I: number[] = [];
    for (const { ring, stone } of l) {
      const n = ring.length / 2, sg = area(ring) > 0 ? 1 : -1, base = P.length / 3, inner: number[] = []; if (base + n * 28 > 60000) { flush(ox, oz, P, N, I, tall); P = []; N = []; I = []; S = []; }
      if (stone) kerb(ring, sg, ox, oz, P, N, I, S, stone); const lift = tall ? stone! - 0.09 : stone ? 0.1 : 0.05, edge = tall ? 0.36 : stone ? 0.2 : 0.1, foot = stone ? lift : 0.004, out = tall ? 0.25 : stone ? 0.12 : -0.012;
      const at = P.length / 3; for (let e = 0; e < n; e++) { const p = (e + n - 1) % n, q = (e + 1) % n, x = ring[e * 2]!, z = ring[e * 2 + 1]!, a = Math.atan2(z - ring[p * 2 + 1]!, x - ring[p * 2]!), b = Math.atan2(ring[q * 2 + 1]! - z, ring[q * 2]! - x), nx = -(Math.sin(a) + Math.sin(b)) * sg, nz = (Math.cos(a) + Math.cos(b)) * sg, m = Math.hypot(nx, nz) || 1, k2 = Math.min(2.2, 2 / Math.max(0.6, m)), w = edge * k2, X = x + (nx / m) * w, Z = z + (nz / m) * w; P.push(x - ox + (nx / m) * out, G + foot, z - oz + (nz / m) * out, X - ox, G + lift, Z - oz); S.push(STUFF.Soil, STUFF.Soil); N.push((-nx / m) * 0.5, 0.86, (-nz / m) * 0.5, 0, 1, 0); inner.push(X, Z); }
      for (let e = 0; e < n; e++) { const q = (e + 1) % n; I.push(at + e * 2, at + q * 2, at + e * 2 + 1, at + e * 2 + 1, at + q * 2, at + q * 2 + 1); } for (const t of earcut(inner)) I.push(at + t * 2 + 1);
    } flush(ox, oz, P, N, I, tall); S = [];
  } return out;
}

/** The stone rim of a raised bed: outer face, a rounded edge, the top, and a step down to the earth. A wall has a coping that stands out a little. */
function kerb(ring: readonly number[], sg: number, ox: number, oz: number, P: number[], N: number[], I: number[], S: number[], H: number): void {
  const n = ring.length / 2, prof: [number, number, number, number][] = H > KERBED ? [[0.03, 0, -1, 0], [0.03, H - 0.09, -1, 0], [0.03, H - 0.09, 0, -1], [0, H - 0.09, 0, -1], [0, H - 0.09, -1, 0], [0, H - 0.014, -1, 0], [0.014, H, 0, 1], [0.276, H, 0, 1], [0.29, H - 0.014, 1, 0], [0.29, H - 0.16, 1, 0]] : [[0, 0, -1, 0], [0, 0.13, -1, 0], [0.012, 0.146, -0.7, 0.7], [0.03, 0.15, 0, 1], [0.13, 0.15, 0, 1], [0.142, 0.14, 0.7, 0.7], [0.145, 0.08, 1, 0]]; // inwards, up, and the normal in that plane
  for (let e = 0; e < n; e++) { const q = (e + 1) % n, h = (e + n - 1) % n, k = (q + 1) % n, x = ring[e * 2]!, z = ring[e * 2 + 1]!, X = ring[q * 2]!, Z = ring[q * 2 + 1]!, l = Math.hypot(X - x, Z - z) || 1, nx = (-(Z - z) / l) * sg, nz = ((X - x) / l) * sg, mitre = (i: number, j: number): [number, number] => { const a = [-(ring[j * 2 + 1]! - ring[i * 2 + 1]!) * sg, (ring[j * 2]! - ring[i * 2]!) * sg], b = Math.hypot(a[0]!, a[1]!) || 1, ux = a[0]! / b + nx, uz = a[1]! / b + nz, m = Math.hypot(ux, uz) || 1, s = Math.min(2, 1 / Math.max(0.4, (ux / m) * nx + (uz / m) * nz)); return [(ux / m) * s, (uz / m) * s]; }, m0 = mitre(h, e), m1 = mitre(q, k), at = P.length / 3;
    for (const [o, y, a, b] of prof) { P.push(x - ox + m0[0] * o, G + y, z - oz + m0[1] * o, X - ox + m1[0] * o, G + y, Z - oz + m1[1] * o); N.push(nx * a, b, nz * a, nx * a, b, nz * a); S.push(STUFF.Stone, STUFF.Stone); } for (let i = 0; i + 1 < prof.length; i++) { const v = at + i * 2; I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
  }
}
