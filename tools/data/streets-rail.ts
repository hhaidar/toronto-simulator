/** Streetcar tracks and the railway (streets-tracks.ts makes the lines), and what streets need to know about them. */
import { WORLD } from '../../src/shared/geo-ref.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { cutToBand } from '../lib/core.ts';
import { DOWNTOWN } from '../../src/shared/sheets.ts';
import { city } from './streets-fetch.ts';
import { abreast, type GEdge, type Network, type Survey } from './streets-graph.ts';
import { wayLine, type Osm } from './streets-osm.ts';
import { RAIL, TRAM, clipTo, trackNet, type Track, type TrackKind } from './streets-tracks.ts';
import { Field, PointGrid, diff, inter, lineLen, median, pointAt, polySet, project, resample, reverse, setArea, simplifyLine, type Line } from './streets-geom.ts';

/** `low`: the parts of `rail` that run in a tunnel below other tracks. */
export interface Tracks { tram: Line[]; rail: Line[]; low: Line[] }

/** Sidings of the railway museum; src/models/landmarks/railway-park.ts lays them. */
export const MUSEUM = (x: number, z: number): boolean => x > -720 && x < -400 && z > 420 && z < 620;
/** Tracks that go on for longer than the map has them, in the City's survey and on the air photo of 2023: from their end in the map. The northern spare track of the Weston line, to Queen Street. */
const LONGER: Line[] = [[-3042.9, -171.2, -3084, -185.4, -3125.6, -199.2]];

export async function tracks(osm: Osm, reach: number, far: number): Promise<Tracks> {
  const rw = await city('railway'), box = (m: number) => [WORLD.minX - m, WORLD.minZ - m, WORLD.maxX + m, WORLD.maxZ + m] as const;
  const net = (kind: TrackKind) => trackNet(osm, rw.filter((r) => r.props.SUBTYPE_CODE === kind.code).flatMap((r) => r.lines!), kind, DOWNTOWN ? MUSEUM : undefined), rails = net(RAIL);
  if (DOWNTOWN) for (const l of LONGER) { const t = rails.flatMap((q) => [q.pts, reverse(q.pts)].map((p) => ({ q, p, d: Math.hypot(p.at(-2)! - l[0]!, p.at(-1)! - l[1]!) }))).reduce((a, b) => (b.d < a.d ? b : a)); if (t.d < 3) t.q.pts = [...t.p, ...l.slice(2)]; else console.warn(`  no track to go on at ${l[0]}, ${l[1]}`); }
  const cut = (l: Track[], m: number): Line[] => l.flatMap((t) => clipTo(t.pts, ...box(m))).flatMap((pts) => cutToBand({ pts, cutA: false, cutB: false }, m).map((c) => c.pts)).sort((a, b) => lineLen(b) - lineLen(a) || a[0]! - b[0]!);
  return { tram: cut(net(TRAM), reach), rail: cut(rails.filter((t) => !t.low), far), low: cut(rails.filter((t) => t.low), far) };
}

/** Middle of the two parallel tracks beside a point: signed distance to the right of (dx,dz), or null. */
export function trackMiddle(tram: Line[]): (x: number, z: number, dx: number, dz: number) => number | null {
  const grid = new PointGrid<[number, number, number]>(6);
  tram.forEach((l, i) => { const q = resample(l, 2); for (let k = 0; k < q.length; k += 2) { const a = Math.max(0, k - 2), b = Math.min(q.length - 2, k + 2), ex = q[b]! - q[a]!, ez = q[b + 1]! - q[a + 1]!, m = Math.hypot(ex, ez) || 1; grid.add(q[k]!, q[k + 1]!, [ex / m, ez / m, i]); } });
  return (x, z, dx, dz) => {
    const off = new Map<number, { o: number; along: number }>();
    for (const h of grid.within(x, z, 6)) {
      if (Math.abs(h.v[0] * dx + h.v[1] * dz) < 0.985) continue;
      const along = Math.abs((h.x - x) * dx + (h.z - z) * dz), o = (h.x - x) * -dz + (h.z - z) * dx;
      const c = off.get(h.v[2]); if (along < 2 && (!c || along < c.along)) off.set(h.v[2], { o, along });
    }
    const v = [...off.values()].map((q) => q.o).sort((a, b) => a - b);
    let best: number | null = null, bd = Infinity;
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) { const g = v[j]! - v[i]!; if (g > 2.6 && g < 4.6) { const m = (v[i]! + v[j]!) / 2; if (Math.abs(m) < bd) { bd = Math.abs(m); best = m; } } }
    return best;
  };
}

/** Distance from a point to the nearest track running alongside, looking sideways in direction n. */
export function trackBeside(tram: Line[]): (x: number, z: number, dx: number, dz: number, nx: number, nz: number) => number {
  const grid = new PointGrid<[number, number]>(8);
  for (const l of tram) { const q = resample(l, 2); for (let k = 0; k < q.length; k += 2) { const a = Math.max(0, k - 2), b = Math.min(q.length - 2, k + 2), ex = q[b]! - q[a]!, ez = q[b + 1]! - q[a + 1]!, m = Math.hypot(ex, ez) || 1; grid.add(q[k]!, q[k + 1]!, [ex / m, ez / m]); } }
  return (x, z, dx, dz, nx, nz) => {
    let best = Infinity;
    for (const h of grid.within(x, z, 15)) { const o = (h.x - x) * nx + (h.z - z) * nz; if (o > 2.6 && o < best && Math.abs(h.v[0] * dx + h.v[1] * dz) > 0.97 && Math.abs((h.x - x) * dx + (h.z - z) * dz) < 1.6) best = o; }
    return best;
  };
}

/** Share of a street's length that has tracks running along it within `r` metres of the line. */
export function trackCover(line: Line, tram: Line[], r: number): number {
  const q = resample(line, 6); let hit = 0, n = 0;
  const near = tram.filter((t) => { for (let i = 0; i < q.length; i += 8) if (project(t, q[i]!, q[i + 1]!).d < 40) return true; return false; });
  for (let i = 0; i < q.length; i += 2) {
    n++;
    const a = Math.max(0, i - 2), b = Math.min(q.length - 2, i + 2), dx = q[b]! - q[a]!, dz = q[b + 1]! - q[a + 1]!, m = Math.hypot(dx, dz) || 1;
    for (const t of near) { const p = project(t, q[i]!, q[i + 1]!); if (p.d > r) continue; const d = pointAt(t, p.s); if (Math.abs(d.dx * dx + d.dz * dz) / m > 0.96) { hit++; break; } }
  }
  return n ? hit / n : 0;
}

/** Is x, z between a street with streetcars and the lane that leads round a platform? Then this is the nearest point of the street, on the side of the tracks. */
export function islands(edges: GEdge[]): (x: number, z: number) => { x: number; z: number } | null {
  const lanes = edges.flatMap((e) => (e.back || e.tram ? [] : edges.filter((t) => t.tram && t.cls !== 'pedestrian' && abreast(e, t)).map((t) => [e, t] as const)));
  return (x, z) => { for (const [e, t] of lanes) { const p = project(e.pts, x, z), q = project(t.pts, x, z); if (p.d < 9 && q.d < 9 && (p.x - x) * (q.x - x) + (p.z - z) * (q.z - z) < 0) return { x: q.x, z: q.z }; } return null; };
}

/**
 * A platform between a street with streetcars and the lane that leads round it is an island. Where the City's survey has nothing but asphalt there, it was built after the survey
 * (College Street, east of Spadina Avenue). Says how many there are. (Those on King Street stand at the kerb: no lane leads past them.)
 */
export function newPlatforms(osm: Osm, edges: GEdge[], sv: Survey): number {
  const island = islands(edges), between = (l: Line): boolean => { const n = l.length / 2 - 1; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += l[i * 2]! / n; z += l[i * 2 + 1]! / n; } return !!island(x, z); };
  const own = osm.ways.filter((w) => w.tags.railway === 'platform' && w.refs[0] === w.refs[w.refs.length - 1] && !/^-/.test(w.tags.layer ?? '')).map((w) => wayLine(osm, w)).filter((l) => l.length >= 8 && between(l)).map((l) => polySet([[l]])).filter((p) => setArea(inter(p, sv.street)) > setArea(p) * 0.9);
  if (own.length) { sv.street = diff(sv.street, ...own); sv.streetF = new Field(sv.street); } return own.length;
}

/**
 * Streetcars with the ground to themselves (Spadina's median, the south side of Queens Quay) get edges of their own, between
 * the same nodes as the street beside them: cls 'pedestrian' keeps cars out, tram = true lets streetcars in.
 */
export function reservations(net: Network, tram: Line[]): void {
  const dense = tram.map((l) => resample(l, 2)), seen = new Set<string>();
  const near = new PointGrid<[number, number, number]>(12);
  dense.forEach((q, i) => { for (let k = 0; k < q.length; k += 2) { const a = Math.max(0, k - 2), b = Math.min(q.length - 2, k + 2), ex = q[b]! - q[a]!, ez = q[b + 1]! - q[a + 1]!, m = Math.hypot(ex, ez) || 1; near.add(q[k]!, q[k + 1]!, [ex / m, ez / m, i * 1000 + (VALLEY ? k >> 7 : 0)]); } }); // (in pieces: behind a loop the same line comes back as the other direction)
  const E = net.edges.length;
  for (let ei = 0; ei < E; ei++) {
    const e = net.edges[ei]!, key = `${Math.min(e.a, e.b)}/${Math.max(e.a, e.b)}`;
    if (e.elevated || e.tram || net.edges.some((g) => g.tram && g.cls !== 'pedestrian' && abreast(e, g)) || e.cls === 'pedestrian' || e.cls === 'service' || seen.has(key)) continue;
    const L = lineLen(e.pts); if (L < 12) continue;
    const mid: Line = [], offs: number[] = []; let n = 0;
    for (let s = Math.min(8, L * 0.2); s <= L - Math.min(8, L * 0.2) + 1e-6; s += 4) {
      const p = pointAt(e.pts, s); n++;
      const off = new Map<number, { o: number; along: number }>();
      for (const h of near.within(p.x, p.z, 17)) {
        if (Math.abs(h.v[0] * p.dx + h.v[1] * p.dz) < 0.96) continue;
        const along = Math.abs((h.x - p.x) * p.dx + (h.z - p.z) * p.dz), o = (h.x - p.x) * -p.dz + (h.z - p.z) * p.dx, c = off.get(h.v[2]);
        if (along < 1.6 && (!c || along < c.along)) off.set(h.v[2], { o, along });
      }
      const v = [...off.values()].map((q) => q.o).sort((a, b) => a - b), want = offs.length ? median(offs.slice(-5)) : NaN; let best: number | null = null, bd = Infinity;
      for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) { const g = v[j]! - v[i]!; if (g < 2.4 || g > 5.2) continue; const m = (v[i]! + v[j]!) / 2, d = Number.isNaN(want) ? Math.abs(m) : Math.abs(m - want); if (d < bd) { bd = d; best = m; } }
      if (best === null || Math.abs(best) < 3 || bd > 2.5 && !Number.isNaN(want)) continue; // (turning tracks near a junction)
      offs.push(best); mid.push(p.x - p.dz * best, p.z + p.dx * best);
    }
    if (mid.length < 4 || offs.length < n * 0.65) continue;
    seen.add(key);
    const A = net.nodes[e.a]!, B = net.nodes[e.b]!, id = net.edges.length;
    net.edges.push({ a: e.a, b: e.b, pts: simplifyLine([A.x, A.z, ...simplifyLine(mid, 0.15), B.x, B.z], 0.01), cls: 'pedestrian', name: e.name, fwd: 1, back: 1, width: 6.5, tram: true, bike: false, parking: [false, false], elevated: false, tags: {}, rev: false, ways: [] });
    net.mouths.push([null, null]); A.edges.push(id); B.edges.push(id);
  }
}
