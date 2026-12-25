/**
 * Does anything stand in the way of cars, bicycles and streetcars, or across a footpath?
 *
 *   bun tools/data/lane-clear.ts [--under] [--at x,z --radius 60] [--width 2.0] [--tall 3.6] [--all] [--json file]
 *
 * Follows every lane and every turn of the simulation through the finished city (extras/scene.ts) and lists what reaches into the room of whoever
 * drives there: walls, columns, decks, buildings, lamps, signs. On ramps and decks that room lies on the roadway, not on the ground. `--under` looks
 * only where streets pass below the railway or the expressway, and there at the footpaths as well. Ends with an error if a car would hit something.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { F, LANE } from '../../src/sim/lanes.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import { loadScene, place, type Thing } from './extras/scene.ts';
import { baked } from '../lib/where.ts';

const arg = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; }, has = (name: string): boolean => process.argv.includes(`--${name}`);
const HALF = Number(arg('width') ?? 2) / 2, TALL = Number(arg('tall') ?? 3.6), ALL = has('all'), UNDER = has('under'), SPOT = arg('at')?.split(',').map(Number), RADIUS = Number(arg('radius') ?? 60);
/** Kerbs, rails and the road itself are no obstacle. */
const FLOOR = 0.28;
/** Who needs how much room to each side of the middle, and how high. */
const WHO = { car: { half: HALF, tall: TALL }, bicycle: { half: 0.35, tall: 2.2 }, streetcar: { half: 1.27, tall: 3.6 }, walker: { half: 0.25, tall: 1.9 } } as const;
type Who = keyof typeof WHO;

const streets = (await Bun.file(baked('streets.json')).json()) as StreetsFile, { net, trams } = layRoads(streets), scene = await loadScene();

const inRing = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1]! > z !== r[k + 1]! > z && x < ((r[k]! - r[i]!) * (z - r[i + 1]!)) / (r[k + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
const decks = streets.decks.filter((d) => (d.kind === 'rail' || d.kind === 'expressway') && d.thickness < d.top - 1).map((d) => { const o = d.poly.outer; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < o.length; i += 2) { x0 = Math.min(x0, o[i]!); x1 = Math.max(x1, o[i]!); z0 = Math.min(z0, o[i + 1]!); z1 = Math.max(z1, o[i + 1]!); } return { d, x0: x0 - 8, z0: z0 - 8, x1: x1 + 8, z1: z1 + 8 }; });
/** Below a deck, or within a few metres of where one goes in. */
const covered = (x: number, z: number): boolean => decks.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].some(([a, b]) => inRing(q.d.poly.outer, x + a!, z + b!)));
/** The city is done in blocks: one table of spots for all of it would be too large. */
const BLOCK = 400; let block = { x: 0, z: 0 };
const wanted = (x: number, z: number): boolean => x >= block.x && x < block.x + BLOCK && z >= block.z && z < block.z + BLOCK && (!SPOT || Math.hypot(x - SPOT[0]!, z - SPOT[1]!) < RADIUS) && (!UNDER || covered(x, z));

/** Spots of 10 cm with everything that passes there: height of the roadway, distance from the middle, who and where. */
interface Pass { y: number; d: number; who: Who; way: number }
const CELL = 0.1, TILE = 6.4, spots = new Map<number, Pass[]>(), tiles = new Set<number>(), key = (i: number, j: number): number => (i + 40000) * 80000 + j + 40000, tile = (i: number, j: number): number => (i + 600) * 1200 + j + 600;
function strip(ax: number, ay: number, az: number, bx: number, by: number, bz: number, who: Who, way: number): void {
  const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) return; const half = WHO[who].half, ux = (bx - ax) / L, uz = (bz - az) / L, ex = Math.abs(uz) * half, ez = Math.abs(ux) * half;
  for (let j = Math.floor((Math.min(az, bz) - ez) / CELL); j <= Math.floor((Math.max(az, bz) + ez) / CELL); j++) for (let i = Math.floor((Math.min(ax, bx) - ex) / CELL); i <= Math.floor((Math.max(ax, bx) + ex) / CELL); i++) {
    const px = (i + 0.5) * CELL - ax, pz = (j + 0.5) * CELL - az, t = px * ux + pz * uz; if (t < -CELL || t > L + CELL) continue; const d = Math.abs(px * uz - pz * ux); if (d > half) continue;
    const y = ay + (by - ay) * Math.max(0, Math.min(1, t / L)), k = key(i, j); let l = spots.get(k); if (!l) { spots.set(k, (l = [])); tiles.add(tile(Math.floor((i * CELL) / TILE), Math.floor((j * CELL) / TILE))); }
    const same = l.find((q) => q.who === who && Math.abs(q.y - y) < 0.8); if (!same) l.push({ y, d, who, way }); else if (d < same.d) { same.d = d; same.y = y; same.way = way; }
  }
}
let metres = 0;
function lay(): void {
  for (let e = 0; e < net.n; e++) {
    const f = net.flag[e]!; if (f & F.Rail) continue; const who: Who = f & F.Bike ? 'bicycle' : 'car';
    for (let k = 1; k < net.pn[e]!; k++) { const o = net.p0[e]! + k, ax = net.X[o - 1]!, az = net.Z[o - 1]!, bx = net.X[o]!, bz = net.Z[o]!; if (!wanted((ax + bx) / 2, (az + bz) / 2)) continue; strip(ax, net.Y[o - 1]!, az, bx, net.Y[o]!, bz, who, e); metres += Math.hypot(bx - ax, bz - az); }
  }
  trams.forEach((r, q) => { for (let k = 1; k < r.n; k++) if (wanted(r.x[k]!, r.z[k]!)) strip(r.x[k - 1]!, 0, r.z[k - 1]!, r.x[k]!, 0, r.z[k]!, 'streetcar', -1 - q); });
  if (UNDER || SPOT) streets.walkEdges.forEach((w, q) => { const a = streets.walkNodes[w.a]!, b = streets.walkNodes[w.b]!, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)); for (let k = 0; k < n; k++) { const x0 = a.x + ((b.x - a.x) * k) / n, z0 = a.z + ((b.z - a.z) * k) / n, x1 = a.x + ((b.x - a.x) * (k + 1)) / n, z1 = a.z + ((b.z - a.z) * (k + 1)) / n; if (wanted(x0, z0)) strip(x0, 0, z0, x1, 0, z1, 'walker', q); } });
}

const passes = (x0: number, z0: number, x1: number, z1: number): boolean => { for (let i = Math.floor(x0 / TILE); i <= Math.floor(x1 / TILE); i++) for (let j = Math.floor(z0 / TILE); j <= Math.floor(z1 / TILE); j++) if (tiles.has(tile(i, j))) return true; return false; };
/** Something in the way. `mid` = its distance from the middle of whoever comes along (m); y0 … y1 = height above the roadway there. */
interface Find { what: string; of: string; who: Who; way: number; x: number; z: number; mid: number; y0: number; y1: number; n: number }
const finds: Find[] = [], many = (t: Thing): boolean => t.mesh.max[0]! - t.mesh.min[0]! > 40 || /sign or awning|cornice|balcony|building|blade|screen|landmark|ground|expressway/.test(t.what);
/** Calls back for spots on the surface of a thing, no more than 12 cm apart, wherever somebody passes. */
function touch(t: Thing, hit: (x: number, y: number, z: number) => void): void {
  const m = t.mesh, r = Math.max(Math.hypot(m.min[0]!, m.min[2]!), Math.hypot(m.max[0]!, m.max[2]!), Math.hypot(m.min[0]!, m.max[2]!), Math.hypot(m.max[0]!, m.min[2]!)) * t.sx; if (r < 400 && !passes(t.x - r, t.z - r, t.x + r, t.z + r)) return;
  const n = m.pos.length / m.stride, w = new Float32Array(n * 3), q = [0, 0, 0]; for (let i = 0; i < n; i++) { place(t, i, q); w.set(q, i * 3); }
  const split = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, deep: number): void => {
    if (Math.max(ay, by, cy) < FLOOR || !passes(Math.min(ax, bx, cx), Math.min(az, bz, cz), Math.max(ax, bx, cx), Math.max(az, bz, cz))) return;
    const ab = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2, bc = (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2, ca = (cx - ax) ** 2 + (cy - ay) ** 2 + (cz - az) ** 2, L = Math.max(ab, bc, ca);
    if (L < 0.0144 || deep > 44) { hit((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3); return; }
    if (L === ab) { const x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2; split(ax, ay, az, x, y, z, cx, cy, cz, deep + 1); split(x, y, z, bx, by, bz, cx, cy, cz, deep + 1); }
    else if (L === bc) { const x = (bx + cx) / 2, y = (by + cy) / 2, z = (bz + cz) / 2; split(ax, ay, az, bx, by, bz, x, y, z, deep + 1); split(ax, ay, az, x, y, z, cx, cy, cz, deep + 1); }
    else { const x = (cx + ax) / 2, y = (cy + ay) / 2, z = (cz + az) / 2; split(ax, ay, az, bx, by, bz, x, y, z, deep + 1); split(x, y, z, bx, by, bz, cx, cy, cz, deep + 1); }
  };
  for (let i = 0; i < m.idx.length; i += 3) { const a = m.idx[i]! * 3, b = m.idx[i + 1]! * 3, c = m.idx[i + 2]! * 3; split(w[a]!, w[a + 1]!, w[a + 2]!, w[b]!, w[b + 1]!, w[b + 2]!, w[c]!, w[c + 1]!, w[c + 2]!, 0); }
}
let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < net.X.length; i++) { x0 = Math.min(x0, net.X[i]!); x1 = Math.max(x1, net.X[i]!); z0 = Math.min(z0, net.Z[i]!); z1 = Math.max(z1, net.Z[i]!); }
for (let bx = x0; bx <= x1; bx += BLOCK) for (let bz = z0; bz <= z1; bz += BLOCK) {
  block = { x: bx, z: bz }; spots.clear(); tiles.clear(); lay(); if (!spots.size) continue;
  for (const t of scene.things) {
    if (t.what === 'tree, leaves') continue; // twigs over the road are cut by the trucks
    const by = new Map<string, Find>();
    touch(t, (x, y, z) => {
      for (const p of spots.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
        const h = y - p.y; if (h < FLOOR || h > WHO[p.who].tall) continue;
        const k = many(t) ? `${p.who},${Math.round(x / 6)},${Math.round(z / 6)},${Math.round(p.y / 3)}` : p.who; let f = by.get(k); if (!f) by.set(k, (f = { what: t.what, of: t.of, who: p.who, way: p.way, x, z, mid: p.d, y0: h, y1: h, n: 0 }));
        f.n++; if (p.d < f.mid) { f.mid = p.d; f.x = x; f.z = z; f.way = p.way; } f.y0 = Math.min(f.y0, h); f.y1 = Math.max(f.y1, h);
      }
    });
    finds.push(...by.values());
  }
}

const street = (q: Find): string => { if (q.who === 'walker') return 'footpath'; if (q.way < 0) return `streetcar line ${-1 - q.way}`; const e = streets.edges[net.edge[q.way]!]; return `${e?.name ?? e?.cls ?? 'crossing'}${net.kind[q.way] === LANE ? '' : ', turning'}${e?.elev ? ', elevated' : ''}`; };
finds.sort((a, b) => a.who.localeCompare(b.who) || a.what.localeCompare(b.what) || a.mid - b.mid);
console.log(`${(metres / 1000).toFixed(1)} km of lanes and turns${UNDER ? ' under decks' : ''}, ${trams.length} streetcar lines, ${scene.things.length} things; a car is ${(HALF * 2).toFixed(1)} m wide and ${TALL} m high`);
for (const [k, l] of Map.groupBy(finds, (q) => `${q.what} in the way of a ${q.who}`)) { console.log(`  ${k}: ${l.length}`); for (const q of ALL ? l : l.slice(0, 14)) console.log(`     (${q.x.toFixed(1)}, ${q.z.toFixed(1)})  ${q.mid.toFixed(2)} m from the middle, ${q.y0.toFixed(2)} … ${q.y1.toFixed(2)} m high, ${street(q)}  [${q.of}]`); if (!ALL && l.length > 14) console.log(`     … ${l.length - 14} more, see --all`); }
const file = arg('json'); if (file) await Bun.write(file, JSON.stringify(finds.map((q) => ({ ...q, street: street(q) })), null, 1));
const hard = finds.filter((q) => q.who !== 'walker').length; console.log(hard ? `\n${hard} OBSTACLES` : '\nthe way is free'); process.exitCode = hard ? 1 : 0;
