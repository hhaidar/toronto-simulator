/**
 * Keeps streets and footpaths out of the ramps of the expressway.
 *
 *   bun tools/data/ramp-clear.ts [--dry]
 *
 * The heights of a ramp follow from its grade, the paths from the pavement on the map, and neither knows of the other. Here a ramp comes down
 * before the street it runs into, crossing included, and not in the middle of it; footpaths that lead through its walls, or under it where
 * nobody can stand, are taken away; and next to a wall people keep to the free side. Ramps that lie on each other where they part get one level. Runs after
 * streets.ts, and does nothing the second time.
 */
import type { Poly, StreetsFile } from '../../src/shared/city-types.ts';
import { Elevated } from '../../src/world/ramps.ts';
import { buffer, diff, Field, inter, offset, polysToSet, project, setArea, toPolys, union, type Paths } from './streets-geom.ts';
import { baked } from '../lib/where.ts';

const PATH = baked('streets.json'), s = (await Bun.file(PATH).json()) as StreetsFile, DRY = process.argv.includes('--dry');
/** As in src/world/ramps.ts: a deck is 1.7 m thick and stands open from 4.2 m. */
const THICK = 1.7, OPEN = 4.2, LOW = 0.35, GRADE = 0.1, HEAD = 2.5;
/** Largest difference in height between two ramps on top of each other that is a flaw, and not one road over the other. */
const LEDGE = 1.2;

// ---- ramps come down before the crossing ----
const N = s.walkNodes, zebra = s.walkEdges.filter((e) => e.kind === 1).map((e) => ({ a: N[e.a]!, b: N[e.b]!, half: e.width / 2 + 0.7 })), streets = s.edges.filter((e) => !e.elev && e.cls !== 'pedestrian');
const off = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
/** Does a street cross here, or people on foot? (dx, dz) = where the ramp is heading. */
const crossed = (x: number, z: number, dx: number, dz: number): boolean => zebra.some((c) => off(x, z, c.a.x, c.a.z, c.b.x, c.b.z) < c.half) || streets.some((e) => {
  for (let i = 0; i + 3 < e.pts.length; i += 2) { const ax = e.pts[i]!, az = e.pts[i + 1]!, bx = e.pts[i + 2]!, bz = e.pts[i + 3]!, L = Math.hypot(bx - ax, bz - az); if (L > 0.1 && Math.abs((bx - ax) * dx + (bz - az) * dz) / L < 0.8 && off(x, z, ax, az, bx, bz) < e.width / 2 + 0.3) return true; }
  return false;
});
let lowered = 0; const feet: Paths[] = [];
for (const e of s.edges) {
  if (!e.elev || e.cls !== 'motorway') continue;
  for (const end of [0, 1] as const) {
    const n = e.elev.length, at = (k: number) => (end ? n - 1 - k : k); if (e.elev[at(0)]! > 0.02 || !s.nodes[end ? e.b : e.a]!.edges.some((i) => !s.edges[i]!.elev)) continue;
    const run = [0]; for (let k = 1; k < n; k++) run.push(run[k - 1]! + Math.hypot(e.pts[at(k) * 2]! - e.pts[at(k - 1) * 2]!, e.pts[at(k) * 2 + 1]! - e.pts[at(k - 1) * 2 + 1]!));
    const spot = (d: number) => { let k = 1; while (k < n - 1 && run[k]! < d) k++; const L = run[k]! - run[k - 1]! || 1, t = Math.min(1, (d - run[k - 1]!) / L), i = at(k - 1) * 2, j = at(k) * 2, dx = (e.pts[j]! - e.pts[i]!) / L, dz = (e.pts[j + 1]! - e.pts[i + 1]!) / L; return { x: e.pts[i]! + dx * L * t, z: e.pts[i + 1]! + dz * L * t, dx, dz, y: e.elev![at(k - 1)]! + (e.elev![at(k)]! - e.elev![at(k - 1)]!) * t }; };
    let clearFrom = 0; for (let d = 0; d <= Math.min(45, run[n - 1]! * 0.7); d += 1) { const q = spot(d); if (q.y > OPEN) break; for (const o of [-1, -0.5, 0, 0.5, 1]) if (crossed(q.x - q.dz * o * (e.width / 2 + 0.3), q.z + q.dx * o * (e.width / 2 + 0.3), q.dx, q.dz)) { clearFrom = d + 1; break; } }
    const before = spot(clearFrom).y; if (clearFrom <= 0 || before < 0.12) continue;
    // points where the climb now begins, so that nothing of it reaches into the street
    const pts: [number, number, number][] = [], old = run.map((d, k) => [d, e.elev![at(k)]!] as const), wants = new Set(run); wants.add(clearFrom); for (let d = clearFrom + 3; d < Math.min(run[n - 1]!, clearFrom + 12); d += 3) wants.add(d);
    const climb = (d: number) => { const u = d - clearFrom; return u <= 0 ? 0 : u < 6 ? (GRADE * u * u) / 12 : GRADE * (u - 3); }; let last = -9;
    for (const d of [...wants].sort((a, b) => a - b)) { if (d - last < 0.8 && d !== run[n - 1]) continue; last = d; const q = spot(d); pts.push([q.x, q.z, d === run[n - 1] ? old[n - 1]![1] : Math.min(q.y, climb(d))]); }
    if (end) pts.reverse(); e.pts = pts.flatMap((p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]); e.elev = pts.map((p) => Math.round(p[2] * 100) / 100); lowered++;
    const foot: number[] = []; for (let k = 0; k < pts.length; k++) { const i = end ? pts.length - 1 - k : k; foot.push(e.pts[i * 2]!, e.pts[i * 2 + 1]!); if (e.elev[i]! > 0.6) break; } feet.push(buffer([foot], e.width / 2, 'butt'));
    console.log(`ramp ${e.name || '-'} at ${e.pts[end ? e.pts.length - 2 : 0]}, ${e.pts[end ? e.pts.length - 1 : 1]}: level for ${clearFrom} m, was ${before.toFixed(2)} m high there`);
  }
}

// ---- two ramps, one level ----
// Where ramps part or meet, one lies on the other for a while. A small step between them is a flaw: both take the lower level there, and the upper one finds back to its own behind it.
const heights = new Map(s.edges.filter((e) => e.elev && e.cls === 'motorway').map((e) => { const run = [0]; for (let k = 1; k < e.elev!.length; k++) run.push(run[k - 1]! + Math.hypot(e.pts[k * 2]! - e.pts[k * 2 - 2]!, e.pts[k * 2 + 1]! - e.pts[k * 2 - 1]!)); return [e, { run, y: e.elev!.slice() }] as const; })); let levelled = 0;
for (const [e, { run, y }] of heights) {
  const L = run[y.length - 1]!, drop: (number | null)[] = y.map(() => null);
  for (const [g, o] of heights) {
    if (g === e || ![g.a, g.b].some((n) => n === e.a || n === e.b)) continue; const end = o.run[o.y.length - 1]!;
    const d = y.map((h, k) => { const c = project(g.pts, e.pts[k * 2]!, e.pts[k * 2 + 1]!); if (c.d > (g.width + e.width) / 2 - 0.3 || c.s < 0.5 || c.s > end - 0.5) return null; let j = 1; while (j < o.y.length - 1 && o.run[j]! < c.s) j++; return h - (o.y[j - 1]! + ((o.y[j]! - o.y[j - 1]!) * (c.s - o.run[j - 1]!)) / (o.run[j]! - o.run[j - 1]! || 1)); });
    if (d.every((v) => v === null || Math.abs(v) < LEDGE)) d.forEach((v, k) => { if (v !== null) drop[k] = Math.max(drop[k] ?? 0, v); });
  }
  const most = Math.max(...drop.map((v) => v ?? 0)); if (most < 0.1) continue; levelled++;
  e.elev = y.map((h, k) => Math.round(Math.max(Math.min(h, 0.06), h - (drop[k] ?? Math.min(0.06 * Math.min(run[k]!, L - run[k]!), drop.reduce<number>((m, v, j) => Math.max(m, (v ?? 0) - Math.abs(run[k]! - run[j]!) * 0.035), 0)))) * 100) / 100);
  console.log(`ramp ${e.name || '-'} at ${e.pts[0]}, ${e.pts[1]}: up to ${most.toFixed(2)} m lower where it lies on another one`);
}

// where a ramp now lies on the ground there is roadway, and no pavement
if (feet.length) {
  const foot = union(...feet), without = (l: Poly[]): Poly[] => l.flatMap((p) => { const own = polysToSet([p]); return setArea(inter(own, foot)) < 0.05 ? [p] : toPolys(diff(own, foot), 0.3); });
  s.road = toPolys(union(polysToSet(s.road), foot), 1); s.sidewalk = without(s.sidewalk); s.plaza = without(s.plaza); s.grass = without(s.grass); s.lot = without(s.lot);
  // posts and boxes that stood there move to the kerb
  const on = new Field(offset(foot, 0.4)), road = new Field(offset(polysToSet(s.road), 0.4)); let moved = 0, gone = 0;
  const aside = (x: number, z: number): [number, number] | null => { if (!on.inside(x, z)) return [x, z]; for (let d = 0.4; d < 7; d += 0.4) for (let k = 0; k < 24; k++) { const px = x + Math.cos((k * Math.PI) / 12) * d, pz = z + Math.sin((k * Math.PI) / 12) * d; if (!road.inside(px, pz)) { moved++; return [Math.round(px * 100) / 100, Math.round(pz * 100) / 100]; } } gone++; return null; };
  const shift = <T extends unknown[]>(l: T[], at: number): T[] => l.flatMap((q) => { const p = aside(q[at] as number, q[at + 1] as number); if (!p) return []; const c = q.slice() as T; c[at] = p[0]; c[at + 1] = p[1]; return [c]; });
  s.lamps = shift(s.lamps, 0); s.trees = shift(s.trees, 0); s.furniture = shift(s.furniture, 1); s.signals = s.signals.map((q) => { const p = aside(q[0]!, q[1]!), c = q.slice() as typeof q; if (p) { c[0] = p[0]; c[1] = p[1]; } return c; }); if (moved + gone) console.log(`${moved} posts moved to the kerb, ${gone} taken away`);
}

// ---- footpaths ----
const ribbons = new Elevated(s).roads;
/** Metres to the nearest ramp nobody can walk under, negative inside it. */
const room = (x: number, z: number): number => {
  let best = 99;
  for (const r of ribbons) for (let i = 0; i + 1 < r.n; i++) {
    const ax = r.x[i]!, az = r.z[i]!, dx = r.x[i + 1]! - ax, dz = r.z[i + 1]! - az, mid = (r.y[i]! + r.y[i + 1]!) / 2; if (mid < 0.15 || (Math.abs(ax - x) > 40 + r.half && Math.abs(r.x[i + 1]! - x) > 40 + r.half)) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (r.len[i]! * r.len[i]!))), y = r.y[i]! + (r.y[i + 1]! - r.y[i]!) * t; if (mid >= OPEN && y - THICK > HEAD) continue; best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z) - r.half);
  }
  return best;
};
const parts = (keep: boolean[]) => { const up = N.map((_, i) => i), find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }; s.walkEdges.forEach((e, i) => { if (keep[i]) up[find(e.a)] = find(e.b); }); const len = new Map<number, number>(); s.walkEdges.forEach((e, i) => { if (keep[i]) len.set(find(e.a), (len.get(find(e.a)) ?? 0) + Math.hypot(N[e.a]!.x - N[e.b]!.x, N[e.a]!.z - N[e.b]!.z)); }); return { find, len }; };
let narrowed = 0; const all = s.walkEdges.map(() => true), whole = parts(all), keep = s.walkEdges.map((e) => {
  const a = N[e.a]!, b = N[e.b]!, L = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.ceil(L)); let free = 99; for (let i = 0; i <= k; i++) free = Math.min(free, room(a.x + ((b.x - a.x) * i) / k, a.z + ((b.z - a.z) * i) / k));
  if (e.kind === 1) return true; if (free < 0.45) return false; const w = Math.round(Math.max(0.6, (free - 0.35) * 2) * 10) / 10; if (w < e.width) { e.width = w; narrowed++; } return true;
});
const cut = keep.filter((k) => !k).length, left = parts(keep); let lost = 0;
// what no longer hangs together with the rest lies between the ramps, where nobody goes
s.walkEdges.forEach((e, i) => { if (keep[i] && left.len.get(left.find(e.a))! < whole.len.get(whole.find(e.a))! / 2) { keep[i] = false; lost++; } });
s.walkEdges = s.walkEdges.filter((_, i) => keep[i]);
const used = new Set(s.walkEdges.flatMap((e) => [e.a, e.b])), name = new Map<number, number>(); s.walkNodes = N.filter((_, i) => used.has(i) && (name.set(i, name.size), true)); for (const e of s.walkEdges) { e.a = name.get(e.a)!; e.b = name.get(e.b)!; }
console.log(`${lowered} ramps come down earlier; ${cut} pieces of footpath led through ramps, ${lost} more led nowhere afterwards; ${narrowed} are narrower now`);
if (!DRY) await Bun.write(PATH, JSON.stringify(s));
