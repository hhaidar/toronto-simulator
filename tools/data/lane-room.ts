/**
 * Room for every lane.
 *
 *   bun tools/data/lane-room.ts [--dry]
 *
 * The edge of the road comes from the map, the lanes follow rules of their own, and in 160 places the wheels ran over a kerb or an island. There the
 * road gives way: it reaches at least 30 cm beyond the wheels of whoever keeps to the middle of the lane. It does so with a taper, as kerbs are built,
 * and an island that becomes narrower keeps a round nose. Whatever stands in the way of a car then steps aside to the nearest pavement, beside the
 * lines of walkers and cyclists where there is room, or goes if there is none. Runs after viaduct.ts (from there on the heights stand) and before
 * everything that is hung up on posts or set up beside the road; does nothing the second time.
 */
import { baked } from '../lib/where.ts';
import type { BuildingsFile, Poly, StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { F } from '../../src/sim/lanes.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import { buffer, closing, diff, Field, inter, offset, PointGrid, polysToSet, polySet, setArea, tidy, toPolys, union, type Paths } from './streets-geom.ts';

const at = (f: string): string => baked(`${f}.json`), s = (await Bun.file(at('streets')).json()) as StreetsFile, DRY = process.argv.includes('--dry');
const built = ((await Bun.file(at('buildings')).json()) as BuildingsFile).buildings.filter((b) => b.y0 < 2.6 && b.y1 > 0.4);
/** Half the track of a car, what the road reaches beyond it, half a car with its mirrors. */
const WHEEL = 1, SHY = 0.3, CAR = 1.15, STEP = 0.5;
/** Over how many metres the kerb returns to where it was, how much of SHY is left there, and the radius of a nose. */
const TAPER = 9, LEFT = 0.1, NOSE = 0.3;

// ---- where wheels leave the road ----
let lanes = new PointGrid<[number, number]>(4), cycle: number[][] = [], road = new Field(polysToSet(s.road)), long = 0, count = 0;
const inside = (x: number, z: number): boolean => x > WORLD.minX + 3 && x < WORLD.maxX - 3 && z > WORLD.minZ + 3 && z < WORLD.maxZ - 3;
const stretches = (): Paths[] => { const net = layRoads(s).net, strips: Paths[] = []; lanes = new PointGrid(4); cycle = []; for (let el = 0; el < net.n; el++) {
  const f = net.flag[el]!; if (f & F.Bike) for (let k = net.p0[el]!, e = k + net.pn[el]! - 1; k < e; k++) if (Math.abs(net.Y[k]!) < 0.3) cycle.push([net.X[k]!, net.Z[k]!, net.X[k + 1]!, net.Z[k + 1]!]);
  if (f & (F.Bike | F.Rail)) continue; if (f & F.Elevated && s.edges[net.edge[net.kind[el] ? net.from[el]! : el]!]?.elev?.some((v) => v < -1)) continue; /* (the expressway on its way below the land lies on a deck of its own) */ let run: number[] = [], last = -1; const p: [number, number, number, number, boolean][] = [];
  for (let k = net.p0[el]!, e = k + net.pn[el]! - 1; k < e; k++) {
    const ax = net.X[k]!, az = net.Z[k]!, ay = net.Y[k]!, bx = net.X[k + 1]!, bz = net.Z[k + 1]!, by = net.Y[k + 1]!, L = Math.hypot(bx - ax, bz - az) || 1e-6, n = Math.max(1, Math.round(L / STEP)), dx = (bx - ax) / L, dz = (bz - az) / L;
    for (let j = 0; j < n; j++) { const t = j / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, low = Math.abs(ay + (by - ay) * t) < 0.3; if (low && inside(x, z)) lanes.add(x, z, [dx, dz]); p.push([x, z, dx, dz, low && inside(x, z) && [-WHEEL, 0, WHEEL].some((o) => !road.inside(x - dz * o, z + dx * o))]); }
  }
  const ribbon = (l: [number, number, number, number, number][]): Paths => (l.length < 2 ? [] : polySet(l.slice(1).map(([x, z, dx, dz, w], i) => { const [u, v, ex, ez, q] = l[i]!; return [[u - ez * q, v + ex * q, x - dz * w, z + dx * w, x + dz * w, z - dx * w, u + ez * q, v - ex * q]]; })));
  /** From sample i on (way = 1) or back from it: along the lane, past its end straight on as long as that is road. */
  const taper = (i: number, way: 1 | -1): Paths => { const l: [number, number, number, number, number][] = []; for (let k = 0; k <= TAPER / STEP; k++) { const q = p[i + k * way], w = WHEEL + SHY - ((SHY - LEFT) * k * STEP) / TAPER; if (q) { l.push([q[0], q[1], q[2], q[3], w]); continue; } const [x, z, dx, dz] = l.at(-1)!, X = x + dx * STEP * way, Z = z + dz * STEP * way; if (k > 1 && !road.inside(X, Z)) break; l.push([X, Z, dx, dz, w]); } return ribbon(l); };
  const close = (): void => { if (run.length >= 4) { strips.push(buffer([run], WHEEL + SHY, 'butt'), taper(last, 1), taper(last - run.length / 2 + 1, -1)); long += (run.length / 2 - 1) * STEP; count++; } run = []; };
  p.forEach(([x, z], i) => { const near = p.slice(Math.max(0, i - 3), i + 4).some((q) => q[4]); if (near) { if (last !== i - 1) close(); run.push(x, z); last = i; } }); close();
} return strips; };

// ---- the road gives way ----
let more: Paths = []; const start = setArea(polysToSet(s.road));
for (let round = 0; round < 5; round++) { // (with a wider road some lanes lie a little differently)
  const strips = stretches(); if (!strips.length) break;
  const walls = offset(polySet(built.map((b) => [b.outer])), 0.25), old = polysToSet(s.road), cut = diff(union(...strips), walls), here = offset(diff(cut, old), 1.2), nose = inter(closing(inter(union(old, cut), offset(here, 4)), NOSE, 'round'), here);
  const room = union(cut, diff(nose, walls)), without = (l: Poly[]): Poly[] => l.flatMap((p) => { const own = polysToSet([p]); return setArea(inter(own, room)) < 0.02 ? [p] : toPolys(diff(own, room), 0.4); });
  more = union(more, diff(room, old)); s.road = toPolys(tidy(union(old, room), 0.01, 0.5), 1); road = new Field(polysToSet(s.road)); s.sidewalk = without(s.sidewalk); s.plaza = without(s.plaza); s.grass = without(s.grass); s.lot = without(s.lot);
}
const fresh = more.length ? new Field(offset(more, 0.35)) : null; if (count) console.log(`${count} stretches, ${long.toFixed(0)} m, where wheels ran over a kerb: ${(setArea(polysToSet(s.road)) - start).toFixed(0)} m² more road`);

// ---- what stands in a lane steps aside ----
const wide = new Field(offset(polysToSet(s.road), 0.35)), house = new Field(polySet(built.map((b) => [b.outer]))), LOOSE = /^(manhole|food_truck|pigeon|gull|muskoka_chair|bike_(share|ebike|dock|kiosk|map|smart))$/;
const barred = (x: number, z: number): boolean => { /* by a car in its lane */ for (const q of lanes.within(x, z, CAR + 0.3)) { const [dx, dz] = q.v, l = Math.abs((x - q.x) * -dz + (z - q.z) * dx), a = Math.abs((x - q.x) * dx + (z - q.z) * dz); if (l < CAR && a < STEP) return true; } return false; };
const r2 = (v: number): number => Math.round(v * 100) / 100, moved: Record<string, number> = {}, gone: Record<string, number> = {}, taken = new PointGrid<number>(4); for (const q of [...s.lamps.map((l) => [l[0], l[1]]), ...s.trees.map((t) => [t[0], t[1]]), ...s.signals.map((g) => [g[0], g[1]]), ...s.furniture.map((f) => [f[1], f[2]])]) taken.add(q[0]!, q[1]!, 0);
/** People walk and cycle here: what has to move looks for a place beside their lines first. */
const tracks = Field.lines(cycle), paths = Field.lines(s.walkEdges.map((e) => { const a = s.walkNodes[e.a]!, b = s.walkNodes[e.b]!; return [a.x, a.z, b.x, b.z]; }));
const aside = (what: string, x: number, z: number): [number, number] | null => {
  if (!barred(x, z) && !fresh?.inside(x, z)) return [x, z];
  for (const free of [0.35, 0]) for (let d = 0.4; d < 9; d += 0.3) for (let k = 0; k < 24; k++) { const px = x + Math.cos((k * Math.PI) / 12) * d, pz = z + Math.sin((k * Math.PI) / 12) * d; if (wide.inside(px, pz) || barred(px, pz) || house.inside(px, pz) || taken.any(px, pz, 0.5) || (free > 0 && (paths.near(px, pz, free).d < free || tracks.near(px, pz, 0.6).d < 0.6))) continue; moved[what] = (moved[what] ?? 0) + 1; taken.add(px, pz, 0); return [r2(px), r2(pz)]; }
  gone[what] = (gone[what] ?? 0) + 1; return null;
};
s.lamps = s.lamps.flatMap((q) => { const p = aside('lamp', q[0], q[1]), c = q.slice() as typeof q; if (!p) return []; c[0] = p[0]; c[1] = p[1]; return [c]; });
s.trees = s.trees.flatMap((q) => { const p = aside('tree', q[0], q[1]), c = q.slice() as typeof q; if (!p) return []; c[0] = p[0]; c[1] = p[1]; return [c]; });
s.furniture = s.furniture.flatMap((q) => { if (LOOSE.test(q[0])) return [q]; const p = aside(q[0], q[1], q[2]), c = q.slice() as typeof q; if (!p) return []; c[1] = p[0]; c[2] = p[1]; return [c]; });
s.signals = s.signals.map((q) => { const p = aside('signal', q[0]!, q[1]!), c = q.slice() as typeof q; if (p) { c[0] = p[0]; c[1] = p[1]; } return c; });
const list = (o: Record<string, number>): string => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k}`).join(', ') || 'nothing';
console.log(`out of the lanes: ${list(moved)}; taken away: ${list(gone)}`);
if (!DRY) await Bun.write(at('streets'), JSON.stringify(s));
