/**
 * The shop houses along the old main streets of the Don Valley sheet: Danforth Avenue, Queen Street East, Gerrard Street, Broadview Avenue. The survey only says that they are low, narrow and full of shops, and such
 * a building counts as new and gets panels of metal; here they are what they are, two and three storeys of brick from before 1930, and about every third one has been painted since. Colours after photographs of the
 * street, spread by the number of each building.
 */
import { rng } from '../../src/core/geo.ts';
import { FacadeStyle, type BuildingRec, type RGB, type StreetsFile } from '../../src/shared/city-types.ts';
import { zoneOf } from '../data/buildings-style.ts';

/** South of this line the streets are the old ones; largest ground of a shop house in m², and its height. */
const OLD = 900, GROUND = 340, TALL = 13;
const BRICK: readonly RGB[] = [[141, 91, 71], [132, 78, 60], [155, 99, 77], [112, 68, 56], [126, 74, 57], [150, 88, 66], [176, 146, 110], [190, 164, 126], [104, 60, 50]];
/** Paint, what goes with it on sills and cornice, and how often. */
const PAINT: readonly (readonly [RGB, RGB, number])[] = [
  [[150, 46, 38], [232, 226, 212], 1.3], [[204, 154, 48], [92, 62, 40], 1], [[44, 84, 138], [234, 230, 220], 1.2], [[232, 228, 216], [58, 60, 64], 2], [[222, 206, 168], [112, 66, 48], 1.6], [[58, 62, 66], [214, 208, 196], 1.5],
  [[62, 118, 116], [236, 232, 220], 0.7], [[136, 152, 128], [240, 236, 226], 0.8], [[182, 98, 62], [238, 230, 214], 0.7], [[176, 186, 190], [70, 74, 80], 1], [[122, 40, 52], [226, 210, 178], 0.6], [[88, 128, 162], [240, 238, 232], 0.7],
];
const area = (r: readonly number[]): number => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j]! * r[i + 1]! - r[i]! * r[j + 1]!; return Math.abs(s / 2); };

/** What stands on a quiet street and is no larger than a house, without a name, is one: ground in m² and height. The map often says no more of it than "building", which counts as a shop. */
const HOME = { least: 40, most: 340, low: 4.4, high: 13 } as const, HOUSE: readonly RGB[] = [[131, 77, 61], [143, 87, 69], [122, 87, 76], [109, 65, 54], [151, 96, 76], [127, 74, 57], [154, 99, 78]], FRAMES: readonly RGB[] = [[233, 227, 211], [57, 59, 58], [89, 64, 50], [68, 89, 80], [231, 225, 212]];
/** Changes the buildings in place; how many became houses. */
export function quietStreets(list: BuildingRec[], s: StreetsFile): number {
  const C = 50, near = new Map<string, [x: number, z: number, half: number, quiet: boolean][]>(), key = (x: number, z: number): string => `${Math.floor(x / C)},${Math.floor(z / C)}`; let n = 0;
  for (const e of s.edges) for (let i = 2; i < e.pts.length; i += 2) { const ax = e.pts[i - 2]!, az = e.pts[i - 1]!, dx = e.pts[i]! - ax, dz = e.pts[i + 1]! - az, m = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 5)); for (let k = 0; k <= m; k++) { const x = ax + (dx * k) / m, z = az + (dz * k) / m, c = key(x, z); (near.get(c) ?? near.set(c, []).get(c)!).push([x, z, e.width / 2, e.cls === 'residential']); } }
  /** Is the street in front of this side a quiet one? */ const quiet = (b: BuildingRec, side: number): boolean => { const o = b.outer, j = ((side + 1) * 2) % o.length, x = (o[side * 2]! + o[j]!) / 2, z = (o[side * 2 + 1]! + o[j + 1]!) / 2; let best = 40, is = false; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const [px, pz, h, q] of near.get(key(x + u * C, z + v * C)) ?? []) { const d = Math.hypot(px - x, pz - z) - h; if (d < best) { best = d; is = q; } } return is; };
  for (const b of list) {
    if (b.y0 > 0.5 || b.name || !b.frontage?.length || (b.use !== 0 && b.use !== 3) || b.y1 < HOME.low || b.y1 > HOME.high || b.holes?.length) continue; const A = area(b.outer); if (A < HOME.least || A > HOME.most || !b.frontage.every((f) => quiet(b, f))) continue;
    const r = rng(b.seed * 5 + 3), four = b.outer.length === 8; b.style = FacadeStyle.BrickHouse; b.use = 1; b.wall = HOUSE[Math.floor(r() * HOUSE.length)]!.map((v) => Math.round(v * (0.94 + r() * 0.1))) as RGB; b.trim = [...FRAMES[Math.floor(r() * FRAMES.length)]!]; b.glass = [66, 73, 77]; b.bayW = Math.round((1.9 + r() * 0.5) * 100) / 100; b.balcony = 0; if (four && !b.roof) b.roof = 1;
    b.groundH = Math.min(3.2, Math.max(2.6, b.y1 - 0.8)); b.floorH = 3; delete b.skin; delete b.coat; n++;
  }
  return n;
}

/** The old streets between Rosedale and the lake. Width of a house in a row, and up to which width a front is one house. */
const TERRACES = /^(cabbagetown|corktown|moss|garden|jamestown|regent|oldtown)$/, UNIT = 5.4, ONE = 9.6;
/**
 * Roofs of the houses west of the Don from before 1910: a ridge along the street and a pointed gable over the bay of every house (`row` in city-types.ts), instead of a flat lid wherever the outline is no plain rectangle. A long outline is
 * a row of houses that got one brick or another. In Rosedale each house stands alone, far back from its street, and has one front door. Changes the buildings in place.
 */
export function gables(list: BuildingRec[], s: StreetsFile): { rows: number; villas: number } {
  const C = 60, near = new Map<string, number[]>(); let rows = 0, villas = 0;
  for (const e of s.edges) if (!e.elev && !/motorway|service|pedestrian/.test(e.cls)) for (let i = 2; i < e.pts.length; i += 2) { const ax = e.pts[i - 2]!, az = e.pts[i - 1]!, dx = e.pts[i]! - ax, dz = e.pts[i + 1]! - az, m = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 5)); for (let k = 0; k <= m; k++) { const x = ax + (dx * k) / m, z = az + (dz * k) / m, c = `${Math.floor(x / C)},${Math.floor(z / C)}`; (near.get(c) ?? near.set(c, []).get(c)!).push(x, z); } }
  for (const b of list) {
    if (b.style !== FacadeStyle.BrickHouse || b.y0 > 0.5 || b.row || b.holes?.length || b.crest || b.y1 < 5 || b.y1 > 14.5) continue; const o = b.outer, n = o.length / 2; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += o[i * 2]! / n; cz += o[i * 2 + 1]! / n; }
    const zone = zoneOf(cx, cz), villa = zone === 'rosedale'; if (!villa && !TERRACES.test(zone)) continue; const r = rng(b.seed * 11 + 5), turn = o.reduce((q, _, i) => (i & 1 ? q : q + o[i]! * o[(i + 3) % (n * 2)]! - o[(i + 2) % (n * 2)]! * o[i + 1]!), 0) > 0 ? 1 : -1;
    /** Outer edge e: its length, how far it looks towards the nearest street, and how far that is. */
    const side = (e: number): { L: number; faces: number; far: number } => { const j = (e + 1) % n, ax = o[e * 2]!, az = o[e * 2 + 1]!, dx = o[j * 2]! - ax, dz = o[j * 2 + 1]! - az, L = Math.hypot(dx, dz) || 1, mx = ax + dx / 2, mz = az + dz / 2; let far = 60, faces = 0; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = near.get(`${Math.floor(mx / C) + u},${Math.floor(mz / C) + v}`) ?? []; for (let k = 0; k < l.length; k += 2) { const d = Math.hypot(l[k]! - mx, l[k + 1]! - mz); if (d < far) { far = d; faces = (((l[k]! - mx) * dz - (l[k + 1]! - mz) * dx) * turn) / L / d; } } } return { L, faces, far }; };
    let front = -1, best = 0; for (const e of villa && !b.frontage.length ? Array.from({ length: n }, (_, i) => i) : b.frontage) { const q = side(e); if (q.L < 3.2 || q.faces < 0.6) continue; const w = q.L * q.faces - q.far * 0.4; if (front < 0 || w > best) { front = e; best = w; } } if (front < 0) continue;
    const { L } = side(front), j = (front + 1) % n, dx = (o[j * 2]! - o[front * 2]!) / L, dz = (o[j * 2 + 1]! - o[front * 2 + 1]!) / L; let D = 0; for (let i = 0; i < n; i++) D = Math.max(D, Math.abs((o[i * 2]! - o[front * 2]!) * dz - (o[i * 2 + 1]! - o[front * 2 + 1]!) * dx)); if (D < 4.5) continue;
    if (villa) { b.frontage = [front]; b.bayW = Math.round(Math.max(2.1 + r() * 0.5, L / 6) * 100) / 100; if (b.roof && n === 4 && r() < 0.5) { villas++; continue; } b.roof = 1; b.row = { e: front, n: 1, gables: r() < 0.72 ? 1 : 0, deep: Math.round(Math.min(D, 15) * 10) / 10 }; villas++; continue; }
    const homes = L < ONE ? 1 : Math.min(15, Math.round(L / UNIT)); if (homes === 1 && b.roof && n === 4 && D > L && r() < 0.35) continue; // (a cottage with its end to the street)
    const w = L / homes, all = (1 << homes) - 1; b.bayW = Math.round((w / Math.max(2, Math.round(w / 1.85))) * 1000) / 1000; b.roof = 1; b.row = { e: front, n: homes, gables: r() < 0.7 ? all : homes === 1 ? 0 : all & 0b101010101010101, deep: Math.round(Math.min(D, 8.2 + r() * 1.6) * 10) / 10 }; rows++;
    if (homes > 1) { const other = (): RGB => (r() < 0.62 ? (b.wall.map((v) => Math.max(20, Math.min(240, Math.round(v * (0.9 + r() * 0.2))))) as RGB) : b.coat ? [...PAINT[Math.floor(r() * PAINT.length)]![0]] : [...HOUSE[Math.floor(r() * HOUSE.length)]!]); b.skin = { ...b.skin, tone: other(), tone2: other() }; }
  }
  return { rows, villas };
}

/** Changes the buildings in place; how many became brick, and how many were painted. */
export function oldFronts(list: BuildingRec[]): { brick: number; paint: number } {
  const sum = PAINT.reduce((s, p) => s + p[2], 0); let brick = 0, paint = 0;
  for (const b of list) {
    if (b.y0 > 0.5 || !b.frontage?.length || b.use !== 3 || b.name || b.outer[1]! < OLD || b.y1 > TALL || b.y1 < 4.4 || area(b.outer) > GROUND) continue; const r = rng(b.seed * 7 + 11);
    if (b.style === FacadeStyle.ModernPodium && r() < 0.8) {
      const upper = b.y1 - 3.9, floors = Math.max(1, Math.round(upper / 3.2)); b.style = FacadeStyle.BrickVictorian; b.wall = [...BRICK[Math.floor(r() * BRICK.length)]!]; b.trim = r() < 0.6 ? [206, 196, 174] : [72, 66, 60]; b.glass = [62, 70, 76]; b.bayW = Math.round((1.75 + r() * 0.75) * 100) / 100;
      if (b.y1 > 6) { b.floorH = Math.round((upper / floors) * 100) / 100; b.groundH = 3.9; } delete b.skin; brick++;
    }
    if ((b.style !== FacadeStyle.BrickVictorian && b.style !== FacadeStyle.BrickHouse) || b.coat || r() > 0.38) continue;
    let at = r() * sum, k = 0; while (k < PAINT.length - 1 && (at -= PAINT[k]![2]) > 0) k++; const [wall, trim] = PAINT[k]!, dim = 0.93 + r() * 0.1; b.wall = wall.map((v) => Math.min(244, Math.round(v * dim))) as RGB; b.trim = [...trim]; b.coat = r() < 0.68 ? 'paint' : 'render'; paint++;
  }
  return { brick, paint };
}

/** The Brick Works as photographs from the Chester Hill Lookout show them: long halls below a shallow roof of pale metal, heights of eaves and ridge above their floor, and colours that the survey does not know. */
const WORKS: Readonly<Record<string, { eave?: number; ridge?: number; wall?: RGB; plain?: true }>> = {
  w369598804: { eave: 5.4, ridge: 11.6, wall: [139, 133, 124], plain: true }, w369598808: { eave: 5, ridge: 8.4 }, w369598806: { eave: 5, ridge: 8.8 }, w369598805: { wall: [221, 223, 220] },
};
/** Gives them those, after they stand on their ground. A roof is two halves that lean on each other: the second ones come back and go to the end of the list, so that nobody's number changes. */
export function halls(list: BuildingRec[]): BuildingRec[] {
  const more: BuildingRec[] = [];
  for (const b of list) {
    const w = b.osm ? WORKS[b.osm] : undefined; if (!w || b.tier || b.style === FacadeStyle.Blank) continue; if (w.wall) b.wall = [...w.wall]; if (w.plain) b.style = FacadeStyle.Blank; if (!w.eave || !w.ridge || b.outer.length !== 8) continue;
    const o = b.outer, side = (i: number): number => Math.hypot(o[((i + 1) % 4) * 2]! - o[i * 2]!, o[((i + 1) % 4) * 2 + 1]! - o[i * 2 + 1]!); if (Math.min(side(0), side(2)) < 9 && Math.min(side(1), side(3)) < 9) continue;
    // corners in turn, a short side from 0 to 1
    const k = side(0) < side(1) ? 0 : 1, P = (i: number): [number, number] => [o[((i + k) % 4) * 2]!, o[((i + k) % 4) * 2 + 1]!], mid = (a: [number, number], c: [number, number]): [number, number] => [Math.round((a[0] + c[0]) * 50) / 100, Math.round((a[1] + c[1]) * 50) / 100], m = mid(P(0), P(1)), n = mid(P(2), P(3)), low = Math.round((b.y0 + w.eave) * 100) / 100, high = Math.round((b.y0 + w.ridge) * 100) / 100;
    if (Math.min(side(0), side(1)) < 9) continue; const half = (r: [number, number][], up: boolean[]): Pick<BuildingRec, 'outer' | 'crest'> => ({ outer: r.flat(), crest: r.flatMap(([x, z], i) => [x, up[i] ? high : low, z]) });
    const { osm: _, name: __, ...rest } = b; more.push({ ...rest, y1: high, roof: 0, bare: true, frontage: [], ...half([m, P(1), P(2), n], [true, false, false, true]) }); Object.assign(b, { y1: high, roof: 0, bare: true, frontage: [], ...half([P(0), m, n, P(3)], [false, true, true, false]) });
  }
  return more;
}
