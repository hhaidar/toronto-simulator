/**
 * No column of the elevated roads stands bare in the asphalt.
 *
 *   bun tools/data/pillar-islands.ts [--dry]
 *
 * viaduct.ts keeps columns clear of every lane, which still leaves some in the wide asphalt between two roads or inside a big junction: nobody drives
 * there, but it looks as if the road ran into a pillar. Here such a column first moves along its beam to a place beside the road, if there is one near
 * by. Where there is none it gets what the City builds there as well: a kerbed island of concrete, drawn out along the traffic, as wide as the lanes,
 * crossings and rails around it allow. Paint, lamps and drains that lay below an island go. Runs after lane-room.ts, which has the last word on where the kerbs are; a second run changes nothing.
 */
import { baked } from '../lib/where.ts';
import { F } from '../../src/sim/lanes.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import { Field, PointGrid, buffer, closing, diff, disc, dropSmall, inter, offset, opening, polysToSet, polySet, r2, setArea, tidy, toPolys, union, type Paths } from './streets-geom.ts';

const PATH = baked('streets.json'), s = (await Bun.file(PATH).json()) as StreetsFile, DRY = process.argv.includes('--dry');
const built = (await Bun.file(baked('buildings.json')).json()) as BuildingsFile;
/** Half a column with its corners; the free strip between a kerb and the wheels; from a column to the edge of its island at least. */
const LEG = 0.72, SHY = 0.35, RIM = 0.35;
const { net } = layRoads(s), road = polysToSet(s.road), roadF = new Field(road);

// ---- what is driven, ridden and walked on, on the ground -------------------------------------------------------------------------------------------
const lanes = new PointGrid<{ i: number; k: number; half: number }>(6), strips = (x: number, z: number, r: number): Paths => {
  const seen = new Set<number>(); for (const q of lanes.within(x, z, r + 4)) seen.add(q.v.i); const out: Paths[] = [];
  for (const i of seen) { const l: number[] = [], p = net.p0[i]!; let half = 0; for (let k = 0; k < net.pn[i]!; k++) { half = halfOf(i); if (Math.hypot(net.X[p + k]! - x, net.Z[p + k]! - z) < r + 8 && net.Y[p + k]! < 3.5) l.push(net.X[p + k]!, net.Z[p + k]!); else if (l.length >= 4) { out.push(buffer([l.splice(0)], half, 'butt')); } else l.length = 0; } if (l.length >= 4) out.push(buffer([l], half, 'butt')); }
  return union(...out);
};
function halfOf(i: number): number { return net.flag[i]! & F.Bike ? 0.75 : net.kind[i] === 0 ? Math.max(1.45, Math.min(net.laneW[i]! / 2, 1.85)) : 1.5; }
for (let i = 0; i < net.n; i++) if (!(net.flag[i]! & F.Trap)) for (let k = 0; k < net.pn[i]!; k++) { const p = net.p0[i]! + k; if (net.Y[p]! < 3.5) lanes.add(net.X[p]!, net.Z[p]!, { i, k, half: halfOf(i) }); }
const walks = new PointGrid<number>(6), cross = (x: number, z: number, r: number): Paths => { const seen = new Set<number>(); for (const q of walks.within(x, z, r + 2)) seen.add(q.v); return union(...[...seen].map((i) => { const w = s.walkEdges[i]!, a = s.walkNodes[w.a]!, b = s.walkNodes[w.b]!; return buffer([[a.x, a.z, b.x, b.z]], w.kind === 1 ? Math.max(1.6, w.width / 2) + 0.2 : 0.9, 'butt'); })); };
s.walkEdges.forEach((w, i) => { const a = s.walkNodes[w.a]!, b = s.walkNodes[w.b]!, L = Math.hypot(b.x - a.x, b.z - a.z); for (let d = 0; d <= L; d += 1) walks.add(a.x + ((b.x - a.x) * d) / (L || 1), a.z + ((b.z - a.z) * d) / (L || 1), i); });
const rails = Field.lines([...s.tram, ...s.rail]), wallF = new Field(polysToSet(built.buildings.filter((b) => b.y0 < 7 && b.y1 > 0.5).map((b) => ({ outer: b.outer })))), waterF = new Field(polysToSet([...s.lake, ...s.pool]));
const posts = new PointGrid<number>(4); for (const q of s.signals) posts.add(q[0], q[1], 0.35); for (const q of s.pillars ?? []) posts.add(q[0], q[1], q[2]);
/** How bad it is to have a column here: 0 good, Infinity impossible. */
const price = (x: number, z: number): number => {
  if (roadF.inside(x, z) || roadF.near(x, z, LEG + 0.15).d < LEG + 0.15) return Infinity; let c = 0;
  for (const q of lanes.within(x, z, 3.4)) if (q.d < q.v.half + LEG + 0.15) return Infinity;
  for (const q of walks.within(x, z, 3)) { const w = s.walkEdges[q.v]!, half = w.kind === 1 ? w.width / 2 : Math.min(0.45, w.width / 2); if (q.d < half + LEG) return Infinity; if (q.d < half + LEG + 0.6) c = 1.5; }
  if (wallF.inside(x, z) || wallF.near(x, z, LEG + 0.5).d < LEG + 0.5 || waterF.inside(x, z) || waterF.near(x, z, 1).d < 1 || rails.near(x, z, 2.4).d < 2.4) return Infinity;
  for (const q of posts.within(x, z, 2)) if (q.d < q.v + LEG + 0.3) return Infinity;
  return c;
};

// ---- one column after the other ------------------------------------------------------------------------------------------------------------------
const bare: { x: number; z: number }[] = []; let slid = 0;
for (const b of s.bents ?? []) for (let k = 7; k < b.length; k++) {
  const [X, Z, nx, nz] = b as [number, number, number, number], at = (o: number): [number, number] => [X + nx * o, Z + nz * o], o0 = b[k]!, [x, z] = at(o0); if (!roadF.inside(x, z)) continue;
  let best = Infinity, to = 0;
  for (let o = b[5]! + LEG + 0.3; o <= b[6]! - LEG - 0.3; o += 0.1) {
    let gap = Infinity; for (let j = 7; j < b.length; j++) if (j !== k) gap = Math.min(gap, Math.abs(b[j]! - o)); if (gap < 2.8) continue;
    // the beam may hang over by a third of its length and span no more than 17 m
    const all = b.slice(7).map((v, j) => (j === k - 7 ? o : v)).sort((p, q) => p - q), lim = Math.max(4.5, (b[6]! - b[5]!) * 0.36); if (all[0]! - b[5]! > lim || b[6]! - all[all.length - 1]! > lim || all.some((v, j) => j > 0 && v - all[j - 1]! > 17)) continue;
    const c = Math.abs(o - o0) + price(...at(o)); if (c < best) { best = c; to = o; }
  }
  if (best < 7) { b[k] = r2(to); slid++; const [px, pz] = at(to); console.log(`moved ${Math.abs(to - o0).toFixed(1)} m along its beam: ${x.toFixed(1)}, ${z.toFixed(1)} -> ${px.toFixed(1)}, ${pz.toFixed(1)}`); } else bare.push({ x, z });
}

// ---- islands ---------------------------------------------------------------------------------------------------------------------------------------
const made: Paths[] = []; const poor: string[] = [];
for (const c of bare) {
  // along the traffic that passes closest
  let near = 1e9, dx = 1, dz = 0; for (const q of lanes.within(c.x, c.z, 14)) if (q.d < near && !(net.flag[q.v.i]! & F.Bike)) { const p = net.p0[q.v.i]! + Math.max(1, q.v.k), l = Math.hypot(net.X[p]! - net.X[p - 1]!, net.Z[p]! - net.Z[p - 1]!); if (l < 0.01) continue; near = q.d; dx = (net.X[p]! - net.X[p - 1]!) / l; dz = (net.Z[p]! - net.Z[p - 1]!) / l; }
  const long = 5.5, wide = 1.5, want = buffer([[c.x - dx * (long - wide), c.z - dz * (long - wide), c.x + dx * (long - wide), c.z + dz * (long - wide)]], wide, 'round');
  const inWay = union(offset(strips(c.x, c.z, 12), SHY), cross(c.x, c.z, 12), buffer(s.tram, 1.7, 'butt')), foot = disc(c.x, c.z, LEG + RIM);
  let isle = opening(diff(want, inWay), 0.45); isle = union(isle.length ? polysToSet(toPolys(isle).filter((p) => setArea(inter(polysToSet([p]), foot)) > 0.2)) : [], diff(foot, strips(c.x, c.z, 6)));
  // what is left of the asphalt between the island and a kerb close by would be a slit nobody uses: it is paved over
  const others = diff(offset(isle, 4), road), joined = diff(inter(closing(union(isle, others), 0.55), offset(isle, 2)), others, inWay); isle = tidy(inter(union(isle, joined), road), 0.03);
  const a = setArea(isle); if (a < 2.5) poor.push(`${c.x.toFixed(1)}, ${c.z.toFixed(1)} (${a.toFixed(1)} m²)`); made.push(isle); console.log(`island of ${a.toFixed(1)} m² around ${c.x.toFixed(1)}, ${c.z.toFixed(1)}, ${near.toFixed(1)} m from the nearest line of traffic`);
}
const isles = dropSmall(tidy(closing(union(...made), 0.3, 'round'), 0.03), 1), isleF = new Field(isles);
s.road = toPolys(diff(road, isles)); s.sidewalk.push(...toPolys(isles));

// ---- what lay below them ---------------------------------------------------------------------------------------------------------------------------
let paint = 0; const box = polysToSet(toPolys(isles)); const bounds = toPolys(isles).map((p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.outer.length; i += 2) { a = Math.min(a, p.outer[i]!); c = Math.max(c, p.outer[i]!); b = Math.min(b, p.outer[i + 1]!); d = Math.max(d, p.outer[i + 1]!); } return [a, b, c, d]; });
const touches = (p: number[]): boolean => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]!); c = Math.max(c, p[i]!); b = Math.min(b, p[i + 1]!); d = Math.max(d, p[i + 1]!); } return bounds.some((q) => a < q[2]! + 1 && c > q[0]! - 1 && b < q[3]! + 1 && d > q[1]! - 1); };
s.markings = s.markings.flatMap((m) => {
  if (m.y !== undefined) return [m]; if (m.t >= 4) { if (isleF.inside(m.p[0]!, m.p[1]!) || isleF.near(m.p[0]!, m.p[1]!, 1).d < 1) { paint++; return []; } return [m]; } if (!touches(m.p)) return [m];
  if (m.t >= 2) { const q = polySet([[m.p]]); if (setArea(inter(q, box)) < 0.02) return [m]; paint++; const rest = toPolys(diff(q, offset(box, 0.1)), 0.15); return rest.flatMap((r) => (r.outer.length === 8 ? [{ ...m, p: r.outer.map(r2) }] : [])); }
  const out: typeof s.markings = []; let l: number[] = [], cut = false; const step = 0.25, put = (): void => { if (l.length >= 4 && Math.hypot(l[l.length - 2]! - l[0]!, l[l.length - 1]! - l[1]!) > 0.6) out.push({ ...m, p: l.map(r2) }); l = []; };
  for (let i = 0; i + 3 < m.p.length; i += 2) { const L = Math.hypot(m.p[i + 2]! - m.p[i]!, m.p[i + 3]! - m.p[i + 1]!), n = Math.max(1, Math.ceil(L / step)); for (let j = i ? 1 : 0; j <= n; j++) { const x = m.p[i]! + ((m.p[i + 2]! - m.p[i]!) * j) / n, z = m.p[i + 1]! + ((m.p[i + 3]! - m.p[i + 1]!) * j) / n; if (isleF.inside(x, z) || isleF.near(x, z, 0.15).d < 0.15) { cut = true; put(); } else if (j === 0 || j === n || l.length === 0 || cut) l.push(x, z); else if (l.length >= 4 && j !== 1) { l[l.length - 2] = x; l[l.length - 1] = z; } else l.push(x, z); } }
  if (!cut) return [m]; paint++; put(); return out;
});
const rest = [...(s.bents ?? [])].reduce((n, b) => { for (let k = 7; k < b.length; k++) if (new Field(polysToSet(s.road)).inside(b[0]! + b[2]! * b[k]!, b[1]! + b[3]! * b[k]!)) n++; return n; }, 0);
console.log(`${slid} columns moved, ${bare.length} stand on ${toPolys(isles).length} islands of ${setArea(isles).toFixed(0)} m² together, ${paint} pieces of paint cut back; ${rest} columns left in the asphalt${poor.length ? `; small islands: ${poor.join('; ')}` : ''}`);
if (!DRY) await Bun.write(PATH, JSON.stringify(s));
if (rest) process.exitCode = 1;
