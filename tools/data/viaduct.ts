/**
 * The elevated roads as a structure: how far the deck reaches, what holds it up, what divides it, what lights it.
 *
 *   bun tools/data/viaduct.ts [--dry] [--verbose] [--boards: only the signs]
 *
 * Runs after ramp-clear.ts (from there on the heights stand) and before everything that is set up beside the road. Writes decks, bents, masts and
 * barriers of streets.json (src/shared/city-types.ts) and moves aside what would stick into a deck. Nothing here knows a single place; the rules are:
 *  - The deck reaches from parapet to parapet around every lane that runs on its level. The survey says how wide it was built, the map where people
 *    drive, and the two differ by a lane here and there: what is drawn is both together, and the parapet follows the outer edge of that.
 *  - The City has recorded where each bent stands. One without a record stands where the deck would hang free for more than 23 m.
 *  - A column stands where nobody drives, walks or lives: clear of every lane (not only of the asphalt, whose edge below the deck is a guess), of
 *    ramps that pass below, tracks, footpaths and walls. If there is no such place under the deck the beam reaches out until there is one, and if that
 *    does not help either the bent moves along the road.
 */
import { baked } from '../lib/where.ts';
import { Elevated, SIDE } from '../../src/world/ramps.ts';
import { F } from '../../src/sim/lanes.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { BuildingsFile, RoadEdge, StreetsFile } from '../../src/shared/city-types.ts';
import { city } from './streets-fetch.ts';
import { paintHigh } from './viaduct-paint.ts';
import { overhead } from './viaduct-signs.ts';
import { Field, PointGrid, buffer, clamp, closing, dropSmall, lineLen, offset, polySet, polysToSet, project, r2, setArea, simplifyLine, tidy, toPolys, union, type Line, type Paths } from './streets-geom.ts';

type File = StreetsFile & { columns?: unknown; trails?: number[][] };
const PATH = baked('streets.json'), s = (await Bun.file(PATH).json()) as File, DRY = process.argv.includes('--dry'), TALK = process.argv.includes('--verbose');
const built = (await Bun.file(baked('buildings.json')).json()) as BuildingsFile;
/** As in src/world/ramps.ts: a deck is 1.7 m thick with its girders and stands open from 4.2 m. */
const THICK = 1.7, OPEN = 4.2;
/** From the outermost lane to the outer face of the parapet; thickness of a beam; half a column, corners included; how far one bent may carry the deck. */
const SHY = 0.65, BEAM = 1.3, LEG = 0.72, CARRY = 11.5;

// ---- the roads up there --------------------------------------------------------------------------------------------------------------------------
interface Road { e: RoadEdge; run: number[]; L: number; half: number }
interface Spot { x: number; z: number; dx: number; dz: number; y: number }
const roads: Road[] = s.edges.filter((e) => e.elev && e.elev.some((v) => v > 0.15)).map((e) => { const run = [0]; for (let k = 2; k < e.pts.length; k += 2) run.push(run[run.length - 1]! + Math.hypot(e.pts[k]! - e.pts[k - 2]!, e.pts[k + 1]! - e.pts[k - 1]!)); return { e, run, L: run[run.length - 1]!, half: e.width / 2 }; });
const spot = (r: Road, at: number): Spot => {
  const { e, run } = r; let k = 1; while (k < run.length - 1 && run[k]! < at) k++; const l = run[k]! - run[k - 1]! || 1, t = clamp((at - run[k - 1]!) / l, 0, 1), i = k * 2, dx = (e.pts[i]! - e.pts[i - 2]!) / l, dz = (e.pts[i + 1]! - e.pts[i - 1]!) / l;
  return { x: e.pts[i - 2]! + dx * l * t, z: e.pts[i - 1]! + dz * l * t, dx, dz, y: e.elev![k - 1]! + (e.elev![k]! - e.elev![k - 1]!) * t };
};
const old = s.decks.filter((d) => d.kind === 'expressway'), LEVEL = old[0]?.top ?? 9, up = LEVEL - 0.02;

// ---- decks: as surveyed, and around every lane on their level ------------------------------------------------------------------------------------------
const { net } = layRoads(s);
/** Everything that is driven on between two heights, from parapet to parapet. */
const driven = (lo: number, hi: number): Paths => {
  const strips: Paths[] = [], runs = (n: number, x: (k: number) => number, z: (k: number) => number, y: (k: number) => number, half: number): void => { let l: Line = []; for (let k = 0; k <= n; k++) { if (k < n && y(k) > lo && y(k) < hi) { l.push(x(k), z(k)); continue; } if (l.length >= 4) strips.push(buffer([l], half, 'butt')); l = []; } };
  for (const { e, half } of roads) runs(e.elev!.length, (k) => e.pts[k * 2]!, (k) => e.pts[k * 2 + 1]!, (k) => e.elev![k]!, half + SIDE);
  for (let i = 0; i < net.n; i++) if (net.flag[i]! & F.Elevated && !(net.flag[i]! & (F.Rail | F.Bike))) { const p = net.p0[i]!; runs(net.pn[i]!, (k) => net.X[p + k]!, (k) => net.Z[p + k]!, (k) => net.Y[p + k]!, Math.max(1.5, Math.min(net.laneW[i]! / 2, 1.9)) + SHY); }
  return union(...strips);
};
// (0.6: the seam between the two halves of the deck is closed; the gap beside a ramp that runs alongside stays)
const before = polysToSet(old.map((d) => d.poly)), whole = (p: Paths): Paths => dropSmall(tidy(closing(p, 0.6), 0.1), 60, 6), deck = whole(union(before, driven(up, Infinity))), area = (p: Paths): number => Math.abs(setArea(p));
s.decks = s.decks.filter((d) => d.kind !== 'expressway'); const lay = (p: Paths, top: number): void => { for (const poly of toPolys(p, 60)) s.decks.push({ kind: 'expressway', poly, top, thickness: THICK }); }; lay(deck, LEVEL);
console.log(`deck: ${area(before).toFixed(0)} m² as surveyed, ${area(deck).toFixed(0)} m² with the lanes that ran beside it`);
// Where roads meet or cross up there below that level the crossing is one level piece as well: a parapet belongs around it, not through it.
const low: { top: number; f: Field }[] = [];
for (const top of new Set(s.nodes.flatMap((n) => { const y = n.edges.flatMap((i) => { const e = s.edges[i]!, r = roads.find((q) => q.e === e); if (!r) return []; const end = Math.hypot(e.pts[0]! - n.x, e.pts[1]! - n.z) < 1 ? 0 : e.elev!.length - 1; return [e.elev![end]!]; }); return y.length > 2 && y[0]! > OPEN && y[0]! < up && y.every((v) => Math.abs(v - y[0]!) < 0.03) ? [y[0]!] : []; }))) {
  const p = whole(driven(top - 0.03, top + 0.03)); lay(p, top); low.push({ top, f: new Field(p) }); console.log(`a crossing ${top} m up: ${area(p).toFixed(0)} m²`);
}

// ---- what a column has to keep clear of ----------------------------------------------------------------------------------------------------------
const deckF = new Field(deck), roadF = new Field(polysToSet(s.road)), waterF = new Field(polysToSet([...s.lake, ...s.pool])), ribbon = new PointGrid<{ r: Road; p: Spot; at: number }>(8), lanes = new PointGrid<{ y: number; half: number }>(6);
for (const r of roads) for (let at = 0; at <= r.L; at += 1) { const p = spot(r, at); ribbon.add(p.x, p.z, { r, p, at }); }
for (let i = 0; i < net.n; i++) { if (net.flag[i]! & (F.Rail | F.Trap)) continue; const half = net.flag[i]! & F.Bike ? 0.4 : Math.max(1.4, Math.min(net.laneW[i]! / 2, 2.4)); for (let k = net.p0[i]!; k < net.p0[i]! + net.pn[i]!; k++) lanes.add(net.X[k]!, net.Z[k]!, { y: net.Y[k]!, half });
  // between two lanes that run side by side no column stands either: whoever changes over passes there
  const n = net.kind[i] === 0 ? net.left[i]! : -1; if (n < 0 || net.edge[n] !== net.edge[i] || net.dir[n] !== net.dir[i]) continue; const line: number[] = []; for (let k = net.p0[n]!; k < net.p0[n]! + net.pn[n]!; k++) line.push(net.X[k]!, net.Z[k]!); for (let k = net.p0[i]!; k < net.p0[i]! + net.pn[i]!; k++) { const c = project(line, net.X[k]!, net.Z[k]!); if (c.d < 6.5) lanes.add((net.X[k]! + c.x) / 2, (net.Z[k]! + c.z) / 2, { y: net.Y[k]!, half: 0.9 }); } }
let marks: Paths = []; try { const { LANDMARKS } = await import('../../src/models/landmarks/index.ts'); marks = union(...LANDMARKS.map((d) => polySet(d.build().solid.filter((q) => q.length >= 6).map((q) => [q])))); } catch (e) { console.warn('landmark models left out:', String(e).slice(0, 160)); }
const wallF = new Field(union(polysToSet(built.buildings.filter((b) => b.y0 < 7 && b.y1 > 0.5).map((b) => ({ outer: b.outer }))), marks)), paths = new PointGrid<number>(6), rails = Field.lines([...s.tram, ...s.rail]), posts = new PointGrid<number>(4);
for (const w of s.walkEdges) { const a = s.walkNodes[w.a]!, b = s.walkNodes[w.b]!, L = Math.hypot(b.x - a.x, b.z - a.z), half = w.kind === 1 ? w.width / 2 : Math.min(0.7, w.width / 2); for (let d = 0; d <= L; d += 0.8) paths.add(a.x + ((b.x - a.x) * d) / (L || 1), a.z + ((b.z - a.z) * d) / (L || 1), half); }
for (const t of s.trails ?? []) for (let d = 0, L = lineLen(t); d < L; d += 1) { const k = pointOn(t, d); paths.add(k[0], k[1], 1.6); }
for (const q of s.signals) posts.add(q[0], q[1], 0.35); for (const q of s.pillars ?? []) posts.add(q[0], q[1], q[2]);
function pointOn(l: Line, at: number): [number, number] { for (let i = 2; i < l.length; i += 2) { const L = Math.hypot(l[i]! - l[i - 2]!, l[i + 1]! - l[i - 1]!); if (at <= L || i === l.length - 2) return [l[i - 2]! + ((l[i]! - l[i - 2]!) * at) / (L || 1), l[i - 1]! + ((l[i + 1]! - l[i - 1]!) * at) / (L || 1)]; at -= L; } return [l[0]!, l[1]!]; }

/** Heights of all roads up there at this point. */
const heights = (x: number, z: number): number[] => { const out = deckF.inside(x, z) ? [LEVEL] : []; for (const q of low) if (q.f.inside(x, z)) out.push(q.top); for (const q of ribbon.within(x, z, 10)) { const { p, r } = q.v; if (Math.abs((x - p.x) * p.dx + (z - p.z) * p.dz) <= 0.55 && Math.abs((x - p.x) * -p.dz + (z - p.z) * p.dx) <= r.half + SIDE) out.push(p.y); } return out; };
/** What it costs to have a column here that carries something `top` high: Infinity where it is in somebody's way, more than nothing where it is close to that. */
const price = (x: number, z: number, top: number): number => {
  let c = 0; const keep = (d: number, least: number, good: number): boolean => { if (d < least) return false; if (d < good) c = Math.max(c, 1 + (3 * (good - d)) / (good - least)); return true; };
  for (const q of lanes.within(x, z, 3.2)) if (q.v.y < top - 0.3 && !keep(q.d, Math.min(1.4, q.v.half) + LEG + 0.15, q.v.half + LEG + 0.35)) return Infinity;
  for (const q of ribbon.within(x, z, 9)) { const { p, r } = q.v; if (p.y < 0.15 || p.y > top - 0.3) continue; if (Math.abs((x - p.x) * p.dx + (z - p.z) * p.dz) <= 0.8 && !keep(Math.abs((x - p.x) * -p.dz + (z - p.z) * p.dx), r.half + SIDE + LEG + 0.1, r.half + SIDE + LEG + 0.35)) return Infinity; }
  for (const q of paths.within(x, z, 5)) if (!keep(q.d, Math.min(0.45, q.v) + LEG, q.v + LEG + 0.25)) return Infinity;
  if (wallF.inside(x, z) || wallF.near(x, z, LEG + 0.6).d < LEG + 0.6 || waterF.inside(x, z) || waterF.near(x, z, 1).d < 1 || rails.near(x, z, 2.4).d < 2.4) return Infinity;
  for (const q of posts.within(x, z, 2.4)) if (q.d < q.v + LEG + 0.5) return Infinity;
  return c + (roadF.inside(x, z) ? 5 : roadF.near(x, z, LEG + 0.2).d < LEG + 0.2 ? 2.5 : 0);
};

// ---- bents --------------------------------------------------------------------------------------------------------------------------------------
interface Bent { x: number; z: number; nx: number; nz: number; y: number; lo: number; hi: number; legs: number[]; b0: number; b1: number; known: boolean }
const bents: Bent[] = [];
/** From edge to edge of what lies at height y across the road, seen from its middle. */
const across = (p: Spot, nx: number, nz: number): [number, number] => { const end = (d: number): number => { let last = 0; for (let o = 0.2, miss = 0; o < 24 && miss < 4; o += 0.2) if (heights(p.x + nx * o * d, p.z + nz * o * d).some((y) => Math.abs(y - p.y) < 0.9)) { last = o; miss = 0; } else miss++; return last * d; }; return [end(-1), end(1)]; };
const STEP = 0.25;
/** The best places for columns under a deck from lo to hi: near where an engineer would put them, and in nobody's way. */
function legsFor(p: Spot, nx: number, nz: number, lo: number, hi: number): { legs: number[]; cost: number } | null {
  const W = hi - lo, top = p.y - THICK, first = Math.floor((lo - 9) / STEP), cost: number[] = []; for (let i = first; i <= Math.ceil((hi + 9) / STEP); i++) { const o = i * STEP, out = Math.max(0, lo + 0.9 - o, o - hi + 0.9); cost.push(price(p.x + nx * o, p.z + nz * o, top) + out * 1.6); }
  const kinds = W < 8.6 ? [1, 2] : W < 15.5 ? [2, 3] : W < 26 ? [3, 2, 4] : [4, 3, 5]; let best: { legs: number[]; cost: number } | null = null;
  kinds.forEach((n, pref) => {
    const inset = Math.min(2.8, W * 0.2), ideal = Array.from({ length: n }, (_, i) => (n === 1 ? (lo + hi) / 2 : lo + inset + ((W - 2 * inset) * i) / (n - 1))), reach = n === 1 ? 2.2 : 8;
    // one after the other from the left, each remembering its best predecessor
    let prev: { o: number; c: number; way: number[] }[] = [];
    ideal.forEach((want, i) => {
      const now: typeof prev = []; for (let k = Math.max(0, Math.round((want - reach) / STEP) - first); k <= Math.min(cost.length - 1, Math.round((want + reach) / STEP) - first); k++) {
        const c = cost[k]!; if (c === Infinity) continue; const o = (k + first) * STEP; let own = c + Math.abs(o - want) * 0.8; if (!i) own += Math.max(0, o - lo - 6) * 4; if (i === n - 1) own += Math.max(0, hi - o - 6) * 4;
        if (!i) { now.push({ o, c: own, way: [o] }); continue; }
        let b = Infinity, from: (typeof prev)[number] | null = null; for (const q of prev) { const gap = o - q.o; if (gap < 2.8) continue; const v = q.c + Math.max(0, gap - 15) * 4; if (v < b) { b = v; from = q; } } if (from) now.push({ o, c: b + own, way: [...from.way, o] });
      }
      prev = now;
    });
    for (const q of prev) { const c = q.c + pref * 2; if (!best || c < best.cost) best = { legs: q.way, cost: c }; }
  });
  return best;
}
const covers = (b: Bent, p: Spot, within: number): boolean => { const o = (p.x - b.x) * b.nx + (p.z - b.z) * b.nz; return Math.abs((p.x - b.x) * -b.nz + (p.z - b.z) * b.nx) <= within && o > b.lo - 0.5 && o < b.hi + 0.5 && Math.abs(p.y - b.y) < 1.5; };
/** Sets up a bent under road r, `at` metres from its start or as near to that as there is room. */
function erect(r: Road, at: number, known: boolean): boolean {
  let best: { b: Bent; cost: number } | null = null;
  for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5.5, -5.5, 7, -7]) {
    if (best && best.cost < 3 + Math.abs(d) * 0.4) break; if (at + d < 0.5 || at + d > r.L - 0.5) continue;
    const p = spot(r, at + d); if (p.y < OPEN + 0.05) continue; const nx = -p.dz, nz = p.dx, [lo, hi] = across(p, nx, nz); if (hi - lo < 3) continue; const q = legsFor(p, nx, nz, lo, hi); if (!q) continue;
    const b0 = Math.min(lo + 0.35, q.legs[0]! - LEG - 0.3), b1 = Math.max(hi - 0.35, q.legs[q.legs.length - 1]! + LEG + 0.3), low = p.y - THICK - Math.min(BEAM, (p.y - THICK) * 0.45); let c = q.cost + Math.abs(d) * 0.4;
    for (let o = b0; o <= b1; o += 0.5) for (const l of lanes.within(p.x + nx * o, p.z + nz * o, 1.6)) if (l.v.y < p.y - THICK - 0.3 && l.v.y + 3.9 > low) c += 3; // the beam is in the way of a road below
    if (!best || c < best.cost) best = { cost: c, b: { x: p.x, z: p.z, nx, nz, y: p.y, lo, hi, legs: q.legs, b0, b1, known } };
  }
  if (!best || best.cost > 60) return false; bents.push(best.b); for (const o of best.b.legs) posts.add(best.b.x + best.b.nx * o, best.b.z + best.b.nz * o, LEG + 1); return true;
}
const surveyed = (await city('bridge')).filter((b) => /Bent/.test(JSON.stringify(b.props))).flatMap((b) => (b.pts ?? []).map(([x, z]) => ({ x, z }))).sort((a, b) => a.x - b.x || a.z - b.z); let taken = 0, nowhere = 0; const none: string[] = [];
for (const q of surveyed) {
  let best: { r: Road; at: number; far: number } | null = null; for (const r of roads) { const c = project(r.e.pts, q.x, q.z); if (c.d > r.half + 3) continue; const p = spot(r, c.s); if (p.y < OPEN) continue; const far = c.d / r.half; if (!best || far < best.far) best = { r, at: c.s, far }; }
  if (!best) { nowhere++; continue; } const p = spot(best.r, best.at); if (bents.some((b) => covers(b, p, 7))) { taken++; continue; }
  if (!erect(best.r, best.at, true)) none.push(`${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
}
const counted = bents.length; let free = 0;
for (let round = 0; round < 3; round++) for (const r of roads) {
  let from = -1; const n = Math.floor(r.L / 2);
  for (let k = 0; k <= n + 1; k++) {
    const at = k * 2, p = k <= n ? spot(r, at) : null; let held = !p || p.y < OPEN; if (p && !held) held = bents.some((b) => covers(b, p, CARRY)) || [-1, 1].some((d) => { for (let u = 1; u <= CARRY; u++) { const w = at + d * u; if (w < 0 || w > r.L) return false; if (spot(r, w).y < OPEN) return true; } return false; });
    if (!held) { if (from < 0) from = at; continue; } if (from < 0) continue; const len = at - 2 - from; if (len < 4) { from = -1; continue; }
    if (round === 2) { free++; none.push(`${spot(r, from + len / 2).x.toFixed(0)}, ${spot(r, from + len / 2).z.toFixed(0)}: ${(len + CARRY * 2).toFixed(0)} m without a hold`); } else for (let i = 0, m = Math.ceil(len / 21); i < m; i++) erect(r, from + (len * (i + 0.5)) / m, false);
    from = -1;
  }
}
const legs = bents.reduce((a, b) => a + b.legs.length, 0), reach = bents.filter((b) => b.b0 < b.lo - 0.4 || b.b1 > b.hi + 0.4).length;
console.log(`${bents.length} bents on ${legs} columns: ${counted} where the City has one, ${bents.length - counted} between them; ${reach} reach beyond the deck to find a place; ${taken} records stand beside another bent, ${nowhere} under nothing that is up`);
if (none.length) console.log(`no place for a column at ${none.length} spots: ${none.slice(0, 12).join('; ')}`);
s.bents = bents.sort((a, b) => a.x - b.x || a.z - b.z).map((b) => [r2(b.x), r2(b.z), Math.round(b.nx * 1e4) / 1e4, Math.round(b.nz * 1e4) / 1e4, r2(b.y - THICK), r2(b.b0), r2(b.b1), ...b.legs.map(r2)]);

// ---- the barrier between the two directions: midway between the innermost lanes --------------------------------------------------------------------
const inner = new PointGrid<{ dx: number; dz: number }>(8), mids: [number, number, number][] = [], first = (i: number): boolean => net.kind[i] === 0 && !!(net.flag[i]! & F.Elevated) && !(net.flag[i]! & (F.Bike | F.Rail)) && s.edges[net.edge[i]!]!.fwd > 1 && net.left[i]! < 0, lane = (i: number): boolean => (net.kind[i] === 0 ? first(i) : net.from[i]! >= 0 && net.to[i]! >= 0 && first(net.from[i]!) && first(net.to[i]!));
const heading = (i: number, k: number): [number, number] => { const a = net.p0[i]! + Math.max(0, k - 1), b = net.p0[i]! + Math.min(net.pn[i]! - 1, k + 1), dx = net.X[b]! - net.X[a]!, dz = net.Z[b]! - net.Z[a]!, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
const held = (i: number, y: number): boolean => y > up || /Gardiner/.test(s.edges[net.edge[net.kind[i] === 0 ? i : net.from[i]!]!]!.name), roadAt = new PointGrid<number>(8); // (west of its last column the road comes down, and the barrier with it)
for (let i = 0; i < net.n; i++) if (lane(i)) for (let k = 0; k < net.pn[i]!; k++) { const [dx, dz] = heading(i, k), p = net.p0[i]! + k; if (held(i, net.Y[p]!)) { inner.add(net.X[p]!, net.Z[p]!, { dx, dz }); roadAt.add(net.X[p]!, net.Z[p]!, net.Y[p]!); } }
for (let i = 0; i < net.n; i++) if (lane(i)) for (let k = 0; k < net.pn[i]!; k += 2) {
  const [dx, dz] = heading(i, k), p = net.p0[i]! + k, x = net.X[p]!, z = net.Z[p]!; if (dx < 0.3 || !held(i, net.Y[p]!)) continue; let b: { x: number; z: number; o: number } | null = null;
  for (const q of inner.within(x, z, 13)) { if (q.v.dx * dx + q.v.dz * dz > -0.9 || Math.abs((q.x - x) * dx + (q.z - z) * dz) > 1.2) continue; const o = (q.x - x) * dz - (q.z - z) * dx; if (o > 0 && (!b || o < b.o)) b = { x: q.x, z: q.z, o }; }
  if (b && (net.Y[p]! > up || b.o < 6.2)) mids.push([(x + b.x) / 2, (z + b.z) / 2, b.o]); // (where the two roads part each has its own parapet)
}
mids.sort((a, b) => a[0] - b[0]); const barriers: Line[] = []; let line: Line = [];
for (let i = 0; i < mids.length; i++) { let x = 0, z = 0, n = 0; for (let k = Math.max(0, i - 4); k <= Math.min(mids.length - 1, i + 4); k++) if (Math.abs(mids[k]![0] - mids[i]![0]) < 14) { x += mids[k]![0]; z += mids[k]![1]; n++; } x /= n; z /= n; const L = line.length; if (L && x - line[L - 2]! > 16) { barriers.push(line); line = []; } else if (L && x - line[L - 2]! < 1) continue; line.push(x, z); } barriers.push(line);
const heightAt = (x: number, z: number): number => { let a = 0, w = 0; for (const q of roadAt.within(x, z, 7)) { const k = 1 / (0.2 + q.d * q.d); a += q.v * k; w += k; } return w ? a / w : LEVEL; };
s.barriers = barriers.filter((l) => l.length >= 4 && lineLen(l) > 12).map((l) => { const c = simplifyLine(l, 0.04), out: number[] = []; for (let i = 0; i < c.length; i += 2) { const x = c[i]!, z = c[i + 1]!, y = heightAt(x, z); if (i) { const px = c[i - 2]!, pz = c[i - 1]!, py = out[out.length - 2]!, n = Math.ceil((x - px) / 8); if (Math.abs(y - py) > 0.03) for (let k = 1; k < n; k++) { const qx = px + ((x - px) * k) / n, qz = pz + ((z - pz) * k) / n; out.push(r2(qx), r2(heightAt(qx, qz)), r2(qz)); } } out.push(r2(x), y > up ? LEVEL : r2(y), r2(z)); } return out; });
console.log(`${s.barriers.length} barriers, ${s.barriers.reduce((a, l) => a + l[l.length - 3]! - l[0]!, 0).toFixed(0)} m; between the innermost lanes of the two directions there are at least ${Math.min(...mids.map((q) => q[2])).toFixed(1)} m`);

// ---- lamps on the parapet, one every 45 m on either side ---------------------------------------------------------------------------------------------
const high = new Elevated(s), masts: [number, number, number, number][] = [];
for (const d of s.decks) if (d.kind === 'expressway' && d.top === LEVEL) { const r = d.poly.outer; let next = 12; for (let i = 0; i < r.length; i += 2) {
  const x0 = r[i]!, z0 = r[i + 1]!, j = (i + 2) % r.length, L = Math.hypot(r[j]! - x0, r[j + 1]! - z0) || 1, dx = (r[j]! - x0) / L, dz = (r[j + 1]! - z0) / L, ox = -dz, oz = dx; // (counter-clockwise from above: the land outside lies on this side)
  const out = deckF.inside(x0 + dx * L * 0.5 + ox * 0.2, z0 + dz * L * 0.5 + oz * 0.2) ? -1 : 1;
  for (; next < L; next += 5) {
    const x = x0 + dx * next, z = z0 + dz * next; if (x < WORLD.minX - 232 || x > WORLD.maxX + 232 || Math.abs(dx) < 0.6) continue; // not across the end of a deck
    if (high.road(x + ox * out * 1.3, z + oz * out * 1.3, LEVEL, null, 0.05, 0.8, false, true) || masts.some((m) => Math.hypot(m[0] - x, m[2] - z) < (Math.cos(m[3]) * -oz * out + Math.sin(m[3]) * -ox * out > 0.6 ? 44 : 9))) continue;
    if (wallF.inside(x, z) || wallF.near(x, z, 1.5).d < 1.5) continue; masts.push([r2(x - ox * out * 0.15), LEVEL, r2(z - oz * out * 0.15), r2(Math.atan2(-ox * out, -oz * out))]);
  }
  next -= L;
} }
// where the expressway comes down they stand on its outer parapets, but not below a bridge
for (const r of roads) if (/Gardiner/.test(r.e.name)) for (let at = 20; at < r.L; at += 5) {
  const p = spot(r, at), o = r.half + SIDE - 0.15, x = p.x - p.dz * o, z = p.z + p.dx * o; if (p.y > up - 0.3 || x < WORLD.minX - 232 || masts.some((m) => Math.hypot(m[0] - x, m[2] - z) < 44 && Math.hypot(m[0] - p.x, m[2] - p.z) < 44 && Math.sign((m[0] - p.x) * -p.dz + (m[2] - p.z) * p.dx) > 0)) continue;
  if (high.road(x - p.dz * 1.3, z + p.dx * 1.3, p.y, null, 0.05, 0.8) || (p.y < 2 && roadF.near(x, z, 9).d < 9) || wallF.near(x, z, 1.2).d < 1.2) continue; masts.push([r2(x), r2(p.y), r2(z), r2(Math.atan2(p.dz, -p.dx))]);
}
s.masts = masts; console.log(`${masts.length} lamps on the parapets`);

// ---- paint and signs --------------------------------------------------------------------------------------------------------------------------------
s.deckPaint = paintHigh(s, net); console.log(`paint up there: ${s.deckPaint.lines.length} lines, ${s.deckPaint.marks.length} arrows and stop bars`);
const signs = overhead(s, net, deckF, wallF, LEVEL); s.gantries = signs.gantries; s.boards = signs.boards; s.barrels = signs.barrels; for (const t of signs.told) console.log(t);
if (process.argv.includes('--boards')) { const own = (await Bun.file(PATH).json()) as File; own.gantries = signs.gantries; own.boards = signs.boards; await Bun.write(PATH, JSON.stringify(own)); process.exit(0); } // nothing but the signs and their steel

// ---- what stood there before ---------------------------------------------------------------------------------------------------------------------------
// Lamp posts and trees are taller than the deck is high; under a ramp that stands on walls there is no room for anything.
const part = (test: (y: number) => boolean, more: number): Paths => union(...roads.flatMap((r) => { const out: Paths[] = []; let l: Line = []; const n = Math.max(1, Math.round(r.L)); for (let k = 0; k <= n + 1; k++) { const p = k <= n ? spot(r, (r.L * k) / n) : null; if (p && test(p.y)) { l.push(p.x, p.z); continue; } if (l.length >= 4) out.push(buffer([l], r.half + SIDE + more, 'butt')); l = []; } return out; }));
const tall = new Field(union(offset(deck, 0.9), part((y) => y > 0.15, 0.9))), solid = new Field(part((y) => y > 0.15 && y < OPEN + 0.1, 0.35)), feet = new PointGrid<number>(4); for (const b of bents) for (const o of b.legs) feet.add(b.x + b.nx * o, b.z + b.nz * o, LEG);
const dry = (x: number, z: number, r: number): boolean => !roadF.inside(x, z) && roadF.near(x, z, r).d >= r && !wallF.inside(x, z) && wallF.near(x, z, r + 0.2).d >= r + 0.2 && !waterF.inside(x, z) && !lanes.within(x, z, 2.2).next().value;
let moved = 0; const gone: Record<string, number> = {};
const aside = (what: string, x: number, z: number, inWay: (x: number, z: number) => boolean, r: number, far: number): [number, number] | null => { if (!inWay(x, z)) return [x, z]; for (let d = 0.3; d < far; d += 0.3) for (let k = 0; k < 24; k++) { const px = x + Math.cos((k * Math.PI) / 12) * d, pz = z + Math.sin((k * Math.PI) / 12) * d; if (!inWay(px, pz) && dry(px, pz, r)) { moved++; return [r2(px), r2(pz)]; } } gone[what] = (gone[what] ?? 0) + 1; return null; };
const shift = <T extends unknown[]>(l: T[], at: number, what: (q: T) => string, inWay: (x: number, z: number) => boolean, r: number, far: number): T[] => l.flatMap((q) => { const p = aside(what(q), q[at] as number, q[at + 1] as number, inWay, r, far); if (!p) return []; const c = q.slice() as T; c[at] = p[0]; c[at + 1] = p[1]; return [c]; });
const nearLeg = (x: number, z: number, r: number): boolean => { for (const _ of feet.within(x, z, r)) return true; return false; };
s.lamps = shift(s.lamps, 0, () => 'lamps', (x, z) => tall.inside(x, z) || nearLeg(x, z, 1.4), 0.35, 5); s.trees = shift(s.trees, 0, () => 'trees', (x, z) => tall.inside(x, z) || nearLeg(x, z, 2), 0.6, 2.5);
s.furniture = shift(s.furniture, 1, (q) => String(q[0]), (x, z) => solid.inside(x, z) || nearLeg(x, z, 1.25), 0.4, 3);
console.log(`${moved} posts, trees and pieces of furniture moved aside; taken away: ${Object.entries(gone).map(([k, v]) => `${v} ${k}`).join(', ') || 'nothing'}`);
delete s.columns;
if (TALK) for (const b of bents) console.log(`  ${b.known ? 'survey' : 'filled'} ${b.x.toFixed(0)}, ${b.z.toFixed(0)} y ${b.y.toFixed(1)} deck ${b.lo.toFixed(1)}…${b.hi.toFixed(1)} columns ${b.legs.map((o) => o.toFixed(1)).join(' ')}`);
if (!DRY) await Bun.write(PATH, JSON.stringify(s));
