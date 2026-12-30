/**
 * Keeps every lane of the valley free, up on the bridges and down in the side streets: what stands or hangs in the way of a bus takes a small step aside, is replaced by a younger tree, or goes if there is no room.
 * The same for cycle tracks: posts, lamps, boxes and trunks keep 0.7 m and more from the middle of one, so that nobody rides into them.
 *
 *   SHEET=valley bun tools/valley/clear.ts [--late] [--dry]        after plan.ts and before everything that is hung up on posts or trees. Running it again changes nothing.
 *
 * tools/data/drive-clear.ts checks the result, together with everything that is not in streets.json.
 */
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import type { RoadSignsFile } from '../../src/world/roadsigns-types.ts';
import { footing, VALLEY, valleyAt } from '../../src/shared/valley.ts';
import { ARMS, loadScene } from '../data/extras/scene.ts';
import { loadSite } from '../data/extras/site.ts';
import { drive, Ways } from '../data/drive-clear.ts';
import { F, LANE } from '../../src/sim/lanes.ts';
import { buffer, closing, diff, disc, Field, fromPath, inter, offset, opening, pieces, PointGrid, polySet, polysToSet, r2, setArea, shoelace, toPolys, union, type Paths } from '../data/streets-geom.ts';
import { corePaths } from '../lib/core.ts';
import { baked } from '../lib/where.ts';
import { levelRoads, valleyMask } from './mesh.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
const path = baked('streets.json'), s = (await Bun.file(path).json()) as StreetsFile, scene = await loadScene(s), site = await loadSite(), way = new Ways(s, { width: 2.6, tall: 3.4, margin: 0.14 }), bikes = new Ways(s, { width: 0.66, tall: 2.16, margin: 0.06, bikes: true }, way.net);
const axis = new PointGrid<number>(4); for (let i = 0; i < way.N; i += 2) axis.add(way.px[i]!, way.pz[i]!, way.py[i]!);
const near = (x: number, z: number, r: number): boolean => axis.any(x, z, r), away = (x: number, z: number): [number, number] => { let b = 99, o: [number, number] = [0, 0]; for (const q of axis.within(x, z, 9)) if (q.d < b) { b = q.d; o = [(x - q.x) / (q.d || 1), (z - q.z) / (q.d || 1)]; } return o; };
type Things = ReturnType<typeof scene.planted>;
const fine = (l: Things): boolean => way.free(l) && bikes.free(l), said: string[] = [];
/** Somewhere to stand: no street, no wall, no path. */
const ground = (x: number, z: number, wall: number): boolean => !site.road.inside(x, z) && site.road.near(x, z, 0.35).d === Infinity && !site.solid.inside(x, z) && site.solid.near(x, z, wall).d === Infinity;
const bridges = new Field(polysToSet(s.decks.filter((d) => d.kind === 'bridge').map((d) => d.poly))), /** Beside a bridge, where the ground lies far below the street. */ below = (x: number, z: number): boolean => valleyAt(x, z) < -1 && !bridges.inside(x, z);

// ---- cycle tracks: the middle of a post keeps so far from theirs
const TRACK = 0.8, rides = new PointGrid<number>(4); for (let i = 0; i < bikes.N; i++) rides.add(bikes.px[i]!, bikes.pz[i]!, bikes.py[i]!);
const ridden = (x: number, z: number, r = TRACK - 0.04): boolean => { const y = footing(x, z); for (const q of rides.within(x, z, r)) if (Math.abs(q.v - y) < 2.5) return true; return false; };
/** Everything that stands somewhere, so that nothing is put on top of it. */ const stands = new PointGrid<number>(3); for (const l of [s.lamps, s.signals, s.trees] as number[][][]) for (const q of l) stands.add(q[0]!, q[1]!, 0); for (const [id, x, z] of s.furniture) if (id !== 'manhole') stands.add(x, z, 0);
/** The nearest spot beside a cycle track, on the pavement or on the strip between it and the lanes, at the same height, where nothing else stands. */
const beside = (x: number, z: number, wall: number, ok: (u: number, v: number) => boolean): [number, number] | null => {
  const y = footing(x, z); for (let r = 0.1; r <= 4; r += 0.1) for (let k = 0; k < 24; k++) { const u = r2(x + Math.cos((k * Math.PI) / 12) * r), v = r2(z + Math.sin((k * Math.PI) / 12) * r); if (ridden(u, v) || !ground(u, v, wall) || Math.abs(footing(u, v) - y) > 0.8) continue; let full = false; for (const q of stands.within(u, v, 0.45)) if (Math.hypot(q.x - x, q.z - z) > 0.12) full = true; if (!full && ok(u, v)) { stands.add(u, v, 0); return [u, v]; } } return null;
};
/** No lane so near. */ const wide = (u: number, v: number, need: number): boolean => { const y = footing(u, v); for (const q of axis.within(u, v, need)) if (q.v > y - 1) return false; return true; };

/** What the steps before made a few centimetres too wide is pavement or lawn, not both. */
const trimLawns = (): void => {
  const twice = opening(inter(polysToSet(s.sidewalk), polysToSet(s.grass)), 0.02, 'miter'), off = offset(twice, 0.03, 'miter'); if (!twice.length) return;
  s.grass = s.grass.flatMap((p) => { const q = polysToSet([p]); return inter(q, twice).length ? (toPolys(diff(q, off), 0.3) as typeof s.grass) : [p]; }); said.push(`${setArea(twice).toFixed(1)} m² of lawn under pavements taken away`);
};

const around = (l: readonly number[]): [number, number, number, number] => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (let i = 0; i < l.length; i += 2) { a = Math.min(a, l[i]!); b = Math.max(b, l[i]!); c = Math.min(c, l[i + 1]!); d = Math.max(d, l[i + 1]!); } return [a, b, c, d]; };
/** Metres from a point to a wall. */
const project = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
/** The nearest lane down on the ground. */ const nearest = (x: number, z: number): { d: number; x: number; z: number } | null => { let b: { d: number; x: number; z: number } | null = null; for (const q of axis.within(x, z, 3)) if (Math.abs(q.v) < 1 && (!b || q.d < b.d)) b = q; return b; };
/** `--late`, once the signs hang and the wires are drawn: the posts of the traffic signs step aside together with what is on them, and no pole or wire of the streetcars goes up through a ramp. */
if (process.argv.includes('--late')) {
  const file = baked('roadsigns.json'), signs = (await Bun.file(file).json()) as RoadSignsFile, extras = JSON.parse(await Bun.file(baked('extras.json')).text()) as ExtrasFile, posts = new Map<string, NonNullable<RoadSignsFile['plates']>>(); let moved = 0, poles = 0, wires = 0;
  for (const p of signs.plates ?? []) { const k = `${p[0].toFixed(2)},${p[2].toFixed(2)}`; posts.set(k, [...(posts.get(k) ?? []), p]); }
  for (const l of posts.values()) {
    const [x, , z] = l[0]!, near = nearest(x, z); if (!near || near.d > 1.95) continue; const by = 1.98 - near.d; let dx = ((x - near.x) / (near.d || 1)) * by, dz = ((z - near.z) / (near.d || 1)) * by; moved++;
    if ((nearest(x + dx, z + dz)?.d ?? 9) < 1.95) { const to = beside(x, z, 0.2, (u, v) => wide(u, v, 1.95)); if (to) { dx = to[0] - x; dz = to[1] - z; } } // (between two lanes, away from one is towards the other)
    for (const p of l) { p[0] = Math.round((p[0] + dx) * 1000) / 1000; p[2] = Math.round((p[2] + dz) * 1000) / 1000; } for (const q of s.furniture) if (Math.hypot(q[1] - x, q[2] - z) < 0.12) { q[1] = r2(q[1] + dx); q[2] = r2(q[2] + dz); } for (const q of [...signs.names, ...(signs.transit ?? [])] as number[][]) if (Math.hypot(q[1]! - x, q[3]! - z) < 0.12) { q[1] = q[1]! + dx; q[3] = q[3]! + dz; }
  }
  let rolled = 0; for (const [id, x, z] of [...s.furniture]) { // the posts of all signs keep out of the cycle tracks too
    if (!/_(post|pole)$/.test(id) || !ridden(x, z, TRACK - 0.1)) continue; const to = beside(x, z, 0.2, (u, v) => wide(u, v, 1.95)); if (!to) continue; rolled++; const dx = to[0] - x, dz = to[1] - z, here = (u: number, v: number): boolean => Math.hypot(u - x, v - z) < 0.12;
    for (const p of signs.plates ?? []) if (here(p[0], p[2])) { p[0] = Math.round((p[0] + dx) * 1000) / 1000; p[2] = Math.round((p[2] + dz) * 1000) / 1000; } for (const q of [...signs.names, ...(signs.transit ?? [])] as number[][]) if (here(q[1]!, q[3]!)) { q[1] = q[1]! + dx; q[3] = q[3]! + dz; } for (const q of s.furniture) if (here(q[1], q[2])) { q[1] = r2(q[1] + dx); q[2] = r2(q[2] + dz); }
  }
  /** A road up there that something as high as y would come through. */ const under = (x: number, z: number, y: number): boolean => { for (const q of axis.within(x, z, 3)) if (q.v > 3 && q.v < y + 0.3) return true; return false; };
  const off: [number, number][] = []; for (const [id, l] of Object.entries(extras.things)) if (/tram_pole/.test(id)) extras.things[id] = l.filter((q) => { if (!under(q[0]!, q[2]!, 8)) return true; off.push([q[0]!, q[2]!]); poles++; return false; });
  extras.wires = extras.wires.filter((w) => { for (let i = 3; i + 2 < w.length; i += 3) if (off.some(([x, z]) => Math.hypot(w[i]! - x, w[i + 2]! - z) < 0.6)) { wires++; return false; } return true; });
  let carts = 0; for (const [id, l] of Object.entries(extras.things)) if (/^(cart|dumpster|bin|crate|cardboard|bags|milk|pallets)/.test(id)) extras.things[id] = l.filter((q) => { const n = nearest(q[0]!, q[2]!), ok = (!n || n.d > 2.2) && !ridden(q[0]!, q[2]!, 0.9); if (!ok) carts++; return ok; });
  trimLawns(); // (once more: courts.ts has laid out its courts since)
  // the last slits between two surfaces, through which one would look down to the lake, go to the one that has most of what is around them
  const slits = pieces(opening(diff(corePaths(0), await valleyMask(), levelRoads(s), polysToSet(s.decks.filter((d) => d.kind === 'cut').map((d) => d.poly)), ...(['road', 'sidewalk', 'plaza', 'grass', 'lot', 'boardwalk', 'pool', 'lake'] as const).map((k) => polysToSet(s[k]))), 0.02, 'miter')).filter((p) => setArea(p) < 3);
  { const kinds = ['grass', 'lot', 'sidewalk', 'plaza'] as const, boxes = kinds.map((k) => s[k].map((p) => around(p.outer))); for (const p of slits) {
    const by = offset(p, 0.12), [a, b, c, d] = around(fromPath(by[0]!)), size = kinds.map((k, i) => setArea(inter(by, polysToSet(s[k].filter((_, j) => { const q = boxes[i]![j]; return !!q && q[0] < b && q[1] > a && q[2] < d && q[3] > c; }))))), k = kinds[size.indexOf(Math.max(...size))]!; (s[k] as typeof s.sidewalk).push(...(toPolys(p, 0.01) as typeof s.sidewalk)); } }
  if (!process.argv.includes('--dry')) { await Bun.write(file, JSON.stringify(signs)); await Bun.write(baked('extras.json'), JSON.stringify(extras)); await Bun.write(path, JSON.stringify(s)); } console.log(`${moved} sign posts moved out of lanes and ${rolled} out of cycle tracks, ${poles} poles and ${wires} wires taken away under ramps, ${carts} carts out of the street, ${slits.length} slits closed`); process.exit(0);
}
const gone = { signals: new Set<number>(), furniture: new Set<number>(), lamps: new Set<number>(), trees: new Set<number>() };
s.signals.forEach((q, i) => {
  const [x, z, yaw] = q, was = q[5] ?? 2; if (!near(x, z, 7) || fine(scene.furnished(ARMS[was]!, '', x, z, yaw))) return; const [ax, az] = away(x, z);
  for (let step = 0; step <= 1.6; step += 0.1) for (let arm = was; arm >= 0; arm--) { const px = r2(x + ax * step), pz = r2(z + az * step); if (!fine(scene.furnished(ARMS[arm]!, '', px, pz, yaw))) continue; q[0] = px; q[1] = pz; if (arm < 2) q[5] = arm; said.push(`signal ${i} by ${step.toFixed(1)} m`); return; }
  gone.signals.add(i);
});
s.furniture.forEach((q, i) => {
  const [id, x, z, yaw] = q; if (id === 'manhole' || (!near(x, z, 4) && !rides.any(x, z, 2)) || fine(scene.furnished(id, '', x, z, yaw))) return; const [ax, az] = away(x, z);
  for (let step = 0.05; step <= 1.6; step += 0.05) { const px = r2(x + ax * step), pz = r2(z + az * step); if (!fine(scene.furnished(id, '', px, pz, yaw))) continue; q[1] = px; q[2] = pz; said.push(`${id} ${i} by ${step.toFixed(2)} m`); return; }
  if (way.free(scene.furnished(id, '', x, z, yaw))) { const to = beside(x, z, 0.3, (u, v) => fine(scene.furnished(id, '', u, v, yaw))); if (to) { q[1] = to[0]; q[2] = to[1]; said.push(`${id} ${i} out of a cycle track`); } return; } // (only a bicycle would meet it: it may stay where there is no room)
  gone.furniture.add(i);
});
let aside = 0; for (const l of [s.signals, s.furniture] as unknown as (readonly unknown[])[][]) l.forEach((o, i) => { // a post keeps as much room to a cycle track as a rider wants
  const sig = l === (s.signals as unknown), q = o as number[], id = sig ? ARMS[q[5] ?? 2]! : (o[0] as string), k = sig ? 0 : 1, x = q[k]!, z = q[k + 1]!; if ((sig ? gone.signals : gone.furniture).has(i) || (!sig && !/_(post|pole)$|^(hydrant|bin|mailbox|news_box|utility_box|parking_meter|park_lamp|planter)$/.test(id)) || !ridden(x, z, TRACK - 0.1)) return;
  const to = beside(x, z, 0.3, (u, v) => fine(scene.furnished(id, '', u, v, q[k + 2]!))); if (to) { q[k] = to[0]; q[k + 1] = to[1]; aside++; }
}); if (aside) said.push(`${aside} posts and boxes farther from cycle tracks`);
s.lamps.forEach((q, i) => {
  const [x, z] = q; if (!near(x, z, 2)) return; const foot = footing(x, z), least = (u: number, v: number): number => Math.min(99, ...[...axis.within(u, v, 4)].filter((p) => p.v > foot - 1.5).map((p) => p.d)); /* (on a bridge the road below is in nobody's way) */ const [ax, az] = away(x, z), d = least(x, z), need = 1.3 + 0.14 + 0.5; if (d >= need) return; let px = r2(x + ax * (need - d)), pz = r2(z + az * (need - d));
  if (least(px, pz) < need - 0.06 || (!below(x, z) && below(px, pz))) { let far = Infinity; for (let r = 2; r < 9 && far === Infinity; r += 0.5) for (let k = 0; k < 24; k++) { const u = x + Math.cos(k * Math.PI / 12) * r, v = z + Math.sin(k * Math.PI / 12) * r; if (least(u, v) > need + 0.4 && ground(u, v, 0.8) && (below(x, z) || !below(u, v))) { far = r; px = r2(u); pz = r2(v); break; } } if (far === Infinity) { gone.lamps.add(i); return; } } // it stood between two lanes
  q[0] = px; q[1] = pz; said.push(`lamp ${i} by ${Math.hypot(px - x, pz - z).toFixed(2)} m`);
});
/** The pavement of all raised roads, and whether something that stands at the height `y` comes up through one or hangs over it. */
const decks = new Ways(s, { width: 6.4, tall: 5, margin: 0, high: true }, way.net), through = (l: Things, y: number): boolean => l.some((t) => { let hit = false; decks.meet(t, (i) => (hit ||= decks.py[i]! > y + 3)); return hit; });
let rolled = 0, heads = 0; s.lamps.forEach((q, i) => { // out of the cycle tracks, and none whose head comes up through a ramp or beside one
  if (gone.lamps.has(i)) return; const lamp = (u: number, v: number): Things => scene.furnished(q[3] === 1 ? 'lamp_globe' : 'lamp_cobra', '', u, v, q[2]);
  if (ridden(q[0], q[1])) { const to = beside(q[0], q[1], 0.3, (u, v) => wide(u, v, 1.9) && way.free(lamp(u, v))); if (to) { q[0] = to[0]; q[1] = to[1]; rolled++; } }
  const at = lamp(q[0], q[1]), y = footing(q[0], q[1]); if (near(q[0], q[1], 7) && (!way.free(at) || through(at, y))) { const to = beside(q[0], q[1], 0.3, (u, v) => wide(u, v, 1.9) && way.free(lamp(u, v)) && !through(lamp(u, v), y)); if (to) { q[0] = to[0]; q[1] = to[1]; } else gone.lamps.add(i); heads++; }
}); said.push(`${rolled} lamps out of cycle tracks, ${heads} out of ramps`);

// ---- what belongs to the roads themselves: feet of bridges, barrels, rails and walls beside a lane, the towers of the power line
/** The lane nearest to a place at about that height, and how far its middle is. */
const lane = (x: number, z: number, y0: number, y1: number, r: number): { d: number; x: number; z: number; y: number } | null => { let b: { d: number; x: number; z: number; y: number } | null = null; for (const q of axis.within(x, z, r)) if (q.v > y0 && q.v < y1 && (!b || q.d < b.d)) b = { d: q.d, x: q.x, z: q.z, y: q.v }; return b; };
const HALF = 1.3 + 0.14; let feet = 0, ends = 0, bent = 0;
for (const q of (s.supports ?? []) as number[][]) {
  const [x, z, nx, nz, top] = q as [number, number, number, number, number]; const keep: number[] = [];
  for (let i = 6; i < q.length; i += 2) { const foot = q[i + 1]!, ok = (u: number): boolean => !lane(x + nx * u, z + nz * u, foot - 0.5, top - 3, HALF + 1.05); let u = q[i]!; if (!ok(u)) { feet++; let found = NaN; for (let d = 0.2; d <= 4 && found !== found; d += 0.2) for (const e of [u + d, u - d]) if (Math.abs(e) < q[5]! - 1.2 && ok(e)) { found = e; break; } if (found !== found) continue; u = r2(found); } if (!keep.some((v, k) => !(k & 1) && Math.abs(v - u) < 2)) keep.push(u, foot); }
  q.splice(6, q.length, ...keep); // a road beside the bridge, at about the height of the beam
  for (const e of [1, -1]) { let cut = 0; while (cut < 3 && [0, 0.6, 1.2].some((k) => { const u = e * (q[5]! - 0.5 - cut - k); return !!lane(q[0]! + nx * u, q[1]! + nz * u, top - 4.7, top - 0.05, HALF + 0.8); })) cut += 0.25; if (cut && cut < 3) { q[5] = r2(q[5]! - cut / 2); q[0] = r2(q[0]! - (nx * e * cut) / 2); q[1] = r2(q[1]! - (nz * e * cut) / 2); for (let i = 6; i < q.length; i += 2) q[i] = r2(q[i]! + (e * cut) / 2); ends++; } }
}
const barrels = s.barrels?.length ?? 0; if (s.barrels) s.barrels = s.barrels.filter(([x, y, z]) => !lane(x!, z!, y! - 1, y! + 1, HALF + 0.46) && ![...rides.within(x!, z!, 0.75)].some((q) => Math.abs(q.v - y!) < 1));
/** Moves the corners of a line that come too close to a lane, straight away from it. */
const push = (l: number[], from: number, step: number, wide: number): void => { for (let i = from; i < l.length; i += step) for (let k = 0; k < 3; k++) { const b = lane(l[i]!, l[i + 2]!, l[i + 1]! - 0.9, l[i + 1]! + 0.9, HALF + wide); if (!b || b.d < 0.3) break; const by = (HALF + wide + 0.02) / b.d; l[i] = r2(b.x + (l[i]! - b.x) * by); l[i + 2] = r2(b.z + (l[i + 2]! - b.z) * by); if (!k) bent++; } };
for (const g of s.guards ?? []) push(g as number[], 1, 4, 0.14); for (const b of s.barriers ?? []) push(b as number[], 0, 3, 0.34);
/** The striped head of a rail that ends at a street stands farther out than the rail: where a lane passes it, the rail ends a little earlier. Two metres of it stay in any case. */
let tips = 0; for (const g of (s.guards ?? []) as number[][]) for (const last of [false, true]) {
  if (((last ? g[0]! >> 2 : g[0]!) & 3) !== 2 || g[0]! & (last ? 32 : 16)) continue; const at = (k: number): number => 1 + 4 * (last ? (g.length - 1) / 4 - 1 - k : k); let cut = 0;
  const was = [...g], bad = (): boolean => !!lane(g[at(0)]!, g[at(0) + 2]!, g[at(0) + 1]! - 0.9, g[at(0) + 1]! + 0.9, HALF + 0.95); if (!bad()) continue;
  for (; cut < 10 && bad(); cut++) { const a = at(0), b = at(1), x = g[a]!, z = g[a + 2]!, L = Math.hypot(g[b]! - x, g[b + 2]! - z), n = (g.length - 1) / 4; if (L < 0.4) { if (n <= 3) break; g.splice(a, 4); continue; } if (n <= 2 && L < 2.3) break; const t = 0.3 / L; for (const k of [0, 1, 2]) g[a + k] = r2(g[a + k]! + (g[b + k]! - g[a + k]!) * t); }
  if (bad()) { g.splice(0, g.length, ...was); const a = at(0), n = lane(g[a]!, g[a + 2]!, g[a + 1]! - 0.9, g[a + 1]! + 0.9, HALF + 0.55); g[0] = g[0]! | (last ? 32 : 16); if (n && n.d > 0.3) { const by = (HALF + 0.57) / n.d; g[a] = r2(n.x + (g[a]! - n.x) * by); g[a + 2] = r2(n.z + (g[a + 2]! - n.z) * by); } } // it runs beside the lane: only its end leans away
  tips++;
}
for (const l of s.power ?? []) for (let i = 0; i < l.pts.length; i += 2) for (let k = 0; k < 4; k++) { const b = lane(l.pts[i]!, l.pts[i + 1]!, -Infinity, Infinity, 5.4); if (!b || b.d < 0.3) break; const by = 5.45 / b.d; l.pts[i] = r2(b.x + (l.pts[i]! - b.x) * by); l.pts[i + 1] = r2(b.z + (l.pts[i + 1]! - b.z) * by); if (!k) said.push('a tower of the power line'); }

type Tree = StreetsFile['trees'][number];
/** A trunk at the very edge of a lane or in a cycle track. */ const tight = (x: number, z: number): boolean => { const y = footing(x, z); for (const q of axis.within(x, z, 1.95)) if (Math.abs(q.v - y) < 1.5) return true; return ridden(x, z, TRACK - 0.1); };
const bad = s.trees.flatMap((t, i) => ((near(t[0], t[1], 9) || rides.any(t[0], t[1], 1)) && (tight(t[0], t[1]) || !fine(scene.planted(t, ''))) ? [i] : [])), them = new Set(bad), others = new PointGrid<number>(5);
s.trees.forEach((t, i) => { if (!them.has(i)) others.add(t[0], t[1], 3); }); for (const [x, z] of s.lamps) others.add(x, z, 1.1); for (const [x, z] of s.signals) others.add(x, z, 1.1); for (const [id, x, z] of s.furniture) if (id !== 'manhole') others.add(x, z, id === 'transit_shelter' ? 2.9 : 1);
const free = (x: number, z: number): boolean => { for (const q of others.within(x, z, 3)) if (q.d < q.v) return false; return true; };
/** The smallest change comes first. A few centimetres already turn a tree round, so that another side of it hangs over the street. */
const TRIES: { out: number; side: number; size: number; cost: number }[] = []; for (const size of [1, 0.9, 0.8, 0.7, 0.6]) for (const out of [0, 0.03, 0.06, 0.1, 0.15, 0.25, 0.4, 0.6, 0.9, 1.3, 1.8, 2.4, 3]) for (const side of [0, 0.07, -0.07, 0.3, -0.3, 1, -1]) TRIES.push({ out, side, size, cost: out + Math.abs(side) * 0.5 + (1 - size) * 6 }); TRIES.sort((a, b) => a.cost - b.cost);
let turned = 0, stepped = 0, smaller = 0;
for (const i of bad) {
  const [x, z, h, crown, kind] = s.trees[i]!, [ax, az] = away(x, z); let done = false;
  for (const q of TRIES) {
    const px = r2(x + ax * q.out - az * q.side), pz = r2(z + az * q.out + ax * q.side), far = q.out > 0.3 || Math.abs(q.side) > 0.2, n = [px, pz, Math.max(3.2, Math.round(h * q.size * 10) / 10), Math.max(0.8, Math.round(crown * q.size * 10) / 10), kind] as Tree; if ((far && (!ground(px, pz, 0.8) || !free(px, pz))) || tight(px, pz) || !fine(scene.planted(n, ''))) continue;
    s.trees[i] = n; others.add(px, pz, 3); if (far) stepped++; else turned++; if (q.size < 1) smaller++; done = true; break;
  }
  if (!done) gone.trees.add(i);
}
// ---- a corner of a house that the map lets a street run through is cut off; whatever faces a street goes on facing it
const houses = (await Bun.file(baked('buildings.json')).json()) as BuildingsFile, cut: string[] = [], boxes = houses.buildings.map((b) => around(b.outer));
/** Takes `half` metres on both sides of a line off every house that has more than `least` m² within `meet` metres of it; `keep`: how much of the house has to stay, `most`: how many m² may go. */
const snip = (l: number[], meet: number, half: number, least: number, keep: number, name: string, most = Infinity): void => {
  let lane: Paths | null = null; const [x0, x1, z0, z1] = around(l);
  for (const [i, b] of houses.buildings.entries()) {
    const [a, c, d, f] = boxes[i]!; if (b.y0 > 3.6 || c < x0 - 5 || a > x1 + 5 || f < z0 - 5 || d > z1 + 5) continue; lane ??= buffer([l], meet, 'butt');
    const was = polySet([[b.outer]]), all = setArea(was); if (setArea(inter(was, lane)) < least) continue; const left = pieces(diff(was, half > meet ? buffer([l], half, 'butt') : lane)).sort((p, q) => setArea(q) - setArea(p))[0]; if (!left || setArea(left) < Math.max(all * keep, all - most)) { cut.push(`not ${b.osm} at ${name}`); continue; }
    const ring = fromPath(left[0]!).map(r2), old = b.outer, ccw = shoelace(ring) > 0 === shoelace(old) > 0; if (!ccw) { const l: number[] = []; for (let i = ring.length - 2; i >= 0; i -= 2) l.push(ring[i]!, ring[i + 1]!); ring.splice(0, ring.length, ...l); }
    const n = old.length / 2, front: number[] = []; for (let i = 0; i < ring.length / 2; i++) { const j = (i + 1) % (ring.length / 2), mx = (ring[i * 2]! + ring[j * 2]!) / 2, mz = (ring[i * 2 + 1]! + ring[j * 2 + 1]!) / 2; if (b.frontage.some((k) => project(mx, mz, old[k * 2]!, old[k * 2 + 1]!, old[((k + 1) % n) * 2]!, old[((k + 1) % n) * 2 + 1]!) < 0.05)) front.push(i); }
    b.outer = ring; b.frontage = front; cut.push(`${name} ${(all - setArea(left)).toFixed(all - setArea(left) < 9 ? 1 : 0)} m²`);
  }
};
for (const e of s.edges) if (!e.elev) snip(e.pts, Math.max(1.7, e.width / 2) + 0.7, 0, 0.6, 0.55, e.name || e.cls);
// the tip of a corner that a car or a bicycle would graze on its way round
for (let e = 0, n = way.net; e < n.n; e++) { const bike = !!(n.flag[e]! & F.Bike); if ((n.kind[e] === LANE && !bike) || n.flag[e]! & (F.Rail | F.Elevated) || n.pn[e]! < 2) continue; const l: number[] = []; for (let k = n.p0[e]!; k < n.p0[e]! + n.pn[e]!; k++) l.push(n.X[k]!, n.Z[k]!); snip(l, bike ? 0.42 : 1.46, bike ? 0.8 : 1.8, 0.002, 0.8, `a turn at ${l[0]!.toFixed(0)},${l[1]!.toFixed(0)}`, 6); }
// ---- where a wheel would run over a kerb, a lawn or a car park, the street gets the piece that it lacks, and what lies there gives way
const run = drive(s, scene, { width: 2.6, tall: 3.4, margin: 0.14 }), open = new Set(run.ends.map((q) => q.lane)), patch: Paths[] = []; let pave = 0;
for (const q of run.flaws) {
  if (q.kind !== 'kerb' || !/Walk|Grass|Lot|Kerb|Plaza/.test(q.on) || run.net.flag[q.lane]! & (F.Elevated | F.Bike | F.Rail)) continue; const L = Math.hypot(q.x1 - q.x, q.z1 - q.z);
  if (open.has(q.lane) && L < 3) { const n = run.net, a = n.p0[q.lane]!, b = a + n.pn[q.lane]! - 1; if ([a, b].some((k) => Math.hypot(n.X[k]! - q.x, n.Z[k]! - q.z) < 2)) continue; } // (the edge of the map)
  let dx = (q.x1 - q.x) / (L || 1), dz = (q.z1 - q.z) / (L || 1), mid: number[] = []; for (let i = 0; i < way.N; i++) if (way.el[i] === q.lane) { const d = Math.min(Math.hypot(way.px[i]! - q.x, way.pz[i]! - q.z), Math.hypot(way.px[i]! - q.x1, way.pz[i]! - q.z1)); if (d < 1.6 || (L > 1 && (way.px[i]! - q.x) * dx + (way.pz[i]! - q.z) * dz > 0 && (way.px[i]! - q.x1) * dx + (way.pz[i]! - q.z1) * dz < 0 && Math.abs((way.px[i]! - q.x) * dz - (way.pz[i]! - q.z) * dx) < 3)) mid.push(way.px[i]!, way.pz[i]!); }
  if (mid.length >= 4) { patch.push(buffer([mid], 1.55, 'round')); pave++; }
}
if (patch.length) {
  const all = union(...patch); type P = { outer: number[]; holes?: number[][] }; const box = pieces(all).map((p) => { const [a, b, c, d] = around(fromPath(p[0]!)); return { p, a, b, c, d }; });
  const meets = (q: P): Paths => { const [a, b, c, d] = around(q.outer), l = box.filter((o) => o.a < b && o.b > a && o.c < d && o.d > c).map((o) => o.p); return l.length ? union(...l) : []; };
  const road = s.road as P[], left = new Set(box); let into = 0;
  for (let i = 0; i < road.length; i++) { const was = polySet([[road[i]!.outer, ...(road[i]!.holes ?? [])]]), mine = [...left].filter((o) => { const [a, b, c, d] = around(road[i]!.outer); return o.a < b && o.b > a && o.c < d && o.d > c && setArea(inter(o.p, was)) > 0.05; }); if (!mine.length) continue; for (const o of mine) left.delete(o); const now = toPolys(union(was, ...mine.map((o) => o.p))) as P[]; into += mine.length; road.splice(i, 1, ...now); i += now.length - 1; }
  for (const key of ['sidewalk', 'plaza', 'grass', 'lot'] as const) { const l = (s[key] ?? []) as P[], out: P[] = []; for (const q of l) { const m = meets(q); if (!m.length || setArea(inter(polySet([[q.outer]]), m)) < 0.01) out.push(q); else out.push(...(toPolys(diff(polySet([[q.outer, ...(q.holes ?? [])]]), m)) as P[]).filter((r) => Math.abs(shoelace(r.outer)) > 0.3)); } (s as unknown as Record<string, P[]>)[key] = out; }
  said.push(`${pave} pieces of street laid (${setArea(all).toFixed(0)} m², ${into} joined on)`);
}
// two pavements that end hardly more than a step apart leave a slit with nothing in it, whose kerb makes a spike out into the lane: it is filled
let gaps = 0; for (const h of run.hits) {
  if (h.y1 > 0.5 || h.road > 2 || !/^ground/.test(h.what)) continue; const here = disc(h.x, h.z, 6); type P = { outer: number[]; holes?: number[][] };
  const set = (l: P[] | undefined): Paths => inter(union(polysToSet((l ?? []).filter((q) => { const [a, b, c, d] = around(q.outer); return h.x > a - 6 && h.x < b + 6 && h.z > c - 6 && h.z < d + 6; }))), here), road = set(s.road), land = union(set(s.sidewalk), set(s.grass), set(s.plaza)); if (!land.length) continue;
  const slits = pieces(inter(diff(closing(land, 1.1), land, road), disc(h.x, h.z, 3))).filter((p) => { const A = setArea(p), [u, v, w, e] = around(fromPath(p[0]!)); return A > 0.03 && A < 4 && !lane((u + v) / 2, (w + e) / 2, -1, 1, 1.35); }); if (!slits.length) continue;
  s.sidewalk.push(...(toPolys(union(...slits), 0.02) as typeof s.sidewalk)); gaps += slits.length;
}
if (gaps) said.push(`${gaps} slits between pavements filled`);
// ---- a landmark whose wall stands in the asphalt gets a kerb in front of it, where that leaves the lane its room
{
  type P = { outer: number[]; holes?: number[][] }; const foot = offset(union(polySet(site.landmarkSolids.map((r) => [[...r]]))), 0.4), road = s.road as P[], box = pieces(foot).map((p) => around(fromPath(p[0]!))), hits = road.flatMap((p, i) => { const [a, b, c, d] = around(p.outer); return box.some((q) => q[0] < b && q[1] > a && q[2] < d && q[3] > c) ? [i] : []; });
  const strips = pieces(inter(polysToSet(hits.map((i) => road[i]!)), foot)).filter((p) => { const l = fromPath(p[0]!); if (setArea(p) < 0.3) return false; for (let i = 0; i < l.length; i += 2) if (lane(l[i]!, l[i + 1]!, -1, 1, HALF + 0.15)) return false; return true; });
  if (strips.length) { const all = union(...strips); s.road = road.flatMap((p, i) => (hits.includes(i) && inter(polysToSet([p]), all).length ? toPolys(diff(polysToSet([p]), all), 0.3) : [p])) as typeof s.road; s.sidewalk.push(...(toPolys(all, 0.3) as typeof s.sidewalk)); said.push(`${strips.length} kerbs in front of walls (${setArea(all).toFixed(1)} m²)`); }
}
trimLawns();
const without = <T>(l: T[], g: Set<number>): T[] => l.filter((_, i) => !g.has(i));
s.signals = without(s.signals, gone.signals); s.lamps = without(s.lamps, gone.lamps); s.furniture = without(s.furniture, gone.furniture); s.trees = without(s.trees, gone.trees);
if (!process.argv.includes('--dry')) await Bun.write(path, JSON.stringify(s));
if (cut.length && !process.argv.includes('--dry')) await Bun.write(baked('buildings.json'), JSON.stringify(houses));
console.log(`${feet} feet and ${ends} beams of bridges, ${barrels - (s.barrels?.length ?? 0)} barrels, ${bent} corners of rails and walls, ${tips} heads of rails`);
console.log(`${said.join(', ')}; houses: ${cut.join(', ') || 'none'}\nin the way of a lane: ${said.length} things moved, ${gone.signals.size} signals and ${gone.furniture.size} other things taken away; ${bad.length} trees, of which ${turned} turned round, ${stepped} moved, ${smaller} smaller, ${gone.trees.size} felled`);
