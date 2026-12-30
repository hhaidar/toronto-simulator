/**
 * Road graph. Topology, names, lanes and directions come from OpenStreetMap; kerb-to-kerb widths and the exact middle of
 * each carriageway are measured against the City's surveyed road polygons.
 *
 * Conventions the rest of the bake (and the traffic simulation) can rely on:
 *  - one node per real intersection, also where a street with a median crosses (University, Spadina, Lake Shore);
 *  - such streets are two one-way edges between the same nodes;
 *  - pts[1] and pts[n-2] sit on the junction mouth: the line through the kerbs of the street being crossed;
 *  - a streetcar reservation separate from the car lanes is its own edge with cls 'pedestrian' and tram = true.
 */
import type { RoadClass } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { BAND, beyond } from '../../src/shared/core.ts';
import { cutToBand, type Piece } from '../lib/core.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { city } from './streets-fetch.ts';
import { wayLine, type Osm, type OsmWay, type Tags } from './streets-osm.ts';
import { Field, PointGrid, buffer, clamp, closing, diff, inter, lineLen, median, offset, opening, pieces, pointAt, polySet, project, quantile, resample, reverse, setArea, simplifyLine, slice, union, type Line, type Paths } from './streets-geom.ts';

/** Ground is modelled this far past the world square, so nothing ends in view. */
export const REACH = 60;
/** The expressway and the railway run on further: they are seen from far away. */
export const FAR_REACH = 240;
export const DECK_H = 9;
/** On the sheet of the Don Valley: does this road lie in the valley? */
const low = VALLEY ? (await import('../valley/low.ts')).isLow : null, over = VALLEY ? (await import('../valley/passes.ts')).passes : null;

/** Halves of one intersection that lie too far from the City's single point for its lights: University Avenue southbound at Front Street. */
const HALVES: Record<number, [number, number][]> = { 75: [[-247.6, 140]] };
export interface GNode { x: number; z: number; signal: boolean; edges: number[]; /** street leaves the map here */ rim: boolean; /** at grade */ ground: boolean; px?: string }
export interface GEdge {
  a: number; b: number; pts: Line; cls: RoadClass; name: string; fwd: number; back: number; width: number;
  tram: boolean; bike: boolean; parking: [boolean, boolean]; elevated: boolean; elev?: number[];
  tags: Tags; /** tags describe the direction b→a */ rev: boolean; ways: number[]; turn?: [string | undefined, string | undefined];
  /** one half of a divided street */ half?: boolean; /** ramps: metres at street level at either end */ foot?: [number, number]; /** tracks in the pavement */ rails?: boolean;
}
export interface Survey {
  /** Surveyed kerb-to-kerb surface of streets (laneways apart). */ street: Paths; lane: Paths; cross: Paths; bay: Paths; lot: Paths; walk: Paths;
  streetF: Field; crossParts: Paths[]; crossF: Field[];
  gardiner: Paths; ramps: Paths; /** the ramps one by one, as recorded */ rampParts: Paths[]; flyover: Paths; water: Paths;
}

const DRIVE: Record<string, RoadClass> = {
  motorway: 'motorway', motorway_link: 'motorway', trunk: 'primary', trunk_link: 'primary', primary: 'primary', primary_link: 'primary', secondary: 'secondary', secondary_link: 'secondary',
  tertiary: 'tertiary', tertiary_link: 'tertiary', residential: 'residential', unclassified: 'residential', living_street: 'residential',
};
const RANK: Record<RoadClass, number> = { motorway: 6, primary: 5, secondary: 4, tertiary: 3, residential: 2, service: 1, pedestrian: 0 };

/** City polygons sorted by what they are. */
export async function survey(): Promise<Survey> {
  const [road, lots, side, water] = await Promise.all([city('road'), city('lot'), city('sidewalk'), city('water')]);
  const pick = (f: (code: string, i: number) => boolean) => polySet(road.filter((r, i) => f(r.props.SUBTYPE_CODE!, i)).flatMap((r) => r.polys!));
  const bridges = road.filter((r) => r.props.SUBTYPE_CODE === '1024');
  // four of the five "Road Bridge" pieces are at street level here; the fifth is the Lake Shore flyover above Spadina
  const isFly = (r: (typeof bridges)[number]) => { const o = r.polys![0]![0]!; let a = Infinity, b = -Infinity; for (let i = 0; i < o.length; i += 2) { a = Math.min(a, o[i]!); b = Math.max(b, o[i]!); } return b - a > 250; };
  const fly = polySet(bridges.filter(isFly).flatMap((r) => r.polys!));
  const cross = pick((c) => c === '1030');
  const street = closing(union(pick((c) => c === '1014' || c === '1030'), polySet(bridges.filter((r) => !isFly(r)).flatMap((r) => r.polys!))), 0.15);
  const lotAll = polySet(lots.flatMap((r) => r.polys!)), walk = polySet(side.flatMap((r) => r.polys!));
  // Lay-bys: slim "parking lot" strips lying along a street belong to the carriageway.
  const streetGrown = offset(street, 0.4);
  const bay: Paths = [];
  for (const p of pieces(diff(lotAll, street))) {
    const a = setArea(p);
    if (a < 12 || a > 900 || setArea(opening(p, 2.3)) > a * 0.12) continue;
    const contact = setArea(inter(offset(p, 0.8), streetGrown)); // ≈ 1.2 m × shared length
    if (contact / 1.2 > (a / 2.6) * 0.45) bay.push(...p);
  }
  const crossParts = pieces(offset(cross, 0.3, 'miter'));
  return {
    street, lane: pick((c) => c === '1005'), cross, bay, lot: diff(lotAll, bay), walk, streetF: new Field(street), crossParts, crossF: crossParts.map((p) => new Field(p)),
    gardiner: pick((c) => c === '1004'), ramps: pick((c) => c === '1007'), rampParts: road.filter((r) => r.props.SUBTYPE_CODE === '1007').flatMap((r) => r.polys!.map((p) => polySet([p]))), flyover: fly, water: polySet(water.flatMap((r) => r.polys!)),
  };
}

// ---------------------------------------------------------------- raw topology

interface Raw { a: number; b: number; pts: Line; tags: Tags; rev: boolean; cls: RoadClass; oneway: boolean; elevated: boolean; /** on the Lake Shore flyover */ fly: boolean; way: number }

const num = (s: string | undefined): number => (s ? parseInt(s, 10) || 0 : 0);
export function laneCount(t: Tags, cls: RoadClass, oneway: boolean): [number, number] {
  const f = num(t['lanes:forward']), b = num(t['lanes:backward']);
  const def = cls === 'primary' || cls === 'secondary' ? 4 : cls === 'motorway' ? 3 : 2;
  const n = num(t.lanes) || (oneway ? Math.max(1, def / 2) : def);
  if (oneway) return [Math.max(1, n), 0];
  if (f && b) return [f, b];
  return [Math.max(1, Math.ceil(n / 2)), Math.max(1, Math.floor(n / 2))];
}

/** Clip a line to the square grown by m; pieces know which ends were cut. */
function clipLine(p: Line, m: number): Piece[] {
  const x0 = WORLD.minX - m, x1 = WORLD.maxX + m, z0 = WORLD.minZ - m, z1 = WORLD.maxZ + m;
  const out: { pts: Line; cutA: boolean; cutB: boolean }[] = [];
  let cur: { pts: Line; cutA: boolean; cutB: boolean } | null = null;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2]!, az = p[i - 1]!, bx = p[i]!, bz = p[i + 1]!;
    let t0 = 0, t1 = 1;
    const cut = (d: number, q: number) => { if (Math.abs(d) < 1e-12) return q >= 0; const t = q / d; if (d < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); return true; };
    const ok = cut(-(bx - ax), ax - x0) && cut(bx - ax, x1 - ax) && cut(-(bz - az), az - z0) && cut(bz - az, z1 - az) && t0 < t1;
    if (!ok) { cur = null; continue; }
    if (!cur || t0 > 0) { cur = { pts: [ax + (bx - ax) * t0, az + (bz - az) * t0], cutA: t0 > 0, cutB: false }; out.push(cur); }
    cur.pts.push(ax + (bx - ax) * t1, az + (bz - az) * t1);
    if (t1 < 1) { cur.cutB = true; cur = null; }
  }
  return BAND ? out.flatMap((c) => cutToBand(c, m)) : out;
}

function rawEdges(o: Osm, sv: Survey): { raw: Raw[]; pos: Map<number, [number, number]>; rim: Set<number> } {
  const sel: { w: OsmWay; cls: RoadClass; pts: Line }[] = [], rampF = new Field(union(sv.ramps, sv.gardiner, sv.street)); // (the foot of a ramp lies on the street)
  for (const w of o.ways) {
    const t = w.tags;
    let cls = DRIVE[t.highway ?? ''];
    if (t.highway === 'construction' && t.construction && DRIVE[t.construction] && t.name) {
      // closed for the subway works in the data, open in our city as long as the surveyed street is there
      const p = resample(wayLine(o, w), 5); let hit = 0;
      for (let i = 0; i < p.length; i += 2) if (sv.streetF.inside(p[i]!, p[i + 1]!)) hit++;
      if (hit > (p.length / 2) * 0.7) cls = DRIVE[t.construction];
    }
    if (!cls || t.area === 'yes') continue;
    if (t.access === 'private' || t.access === 'no' && t.highway !== 'construction' && covered(wayLine(o, w), cls === 'motorway' ? rampF : sv.streetF) < 0.6) continue; // closed for works, but there
    if (/^Harbour Square/.test(t.name ?? '')) continue; // private condo loops on Queens Quay
    if (t.tunnel === 'yes' && RANK[cls] < 3) continue;
    if (VALLEY && !t.name && /^(primary|secondary|tertiary)_link$/.test(t.highway ?? '') && wayLine(o, w).every((x, i, l) => i % 2 || beyond(x, l[i + 1]!) > 8)) continue; // a ramp wholly outside of the band leads nowhere
    sel.push({ w, cls, pts: wayLine(o, w) });
  }
  const use = new Map<number, number>();
  for (const { w } of sel) w.refs.forEach((r, i) => use.set(r, (use.get(r) ?? 0) + (i === 0 || i === w.refs.length - 1 ? 2 : 1)));
  const raw: Raw[] = [], pos = new Map<number, [number, number]>(), rim = new Set<number>(), flyF = new Field(offset(sv.flyover, 0.8));
  let fake = -1;
  for (const { w, cls: kind } of sel) {
    const both = VALLEY && kind === 'motorway' && w.tags.oneway === 'no', cls = both ? 'secondary' : kind; // (the ramp between the parkway, Bayview Avenue and Bloor Street carries both directions)
    const back = w.tags.oneway === '-1', oneway = back || w.tags.oneway === 'yes' || w.tags.junction === 'roundabout' || cls === 'motorway';
    const refs = (back ? w.refs.slice().reverse() : w.refs).filter((r) => o.pos.has(r));
    let s = 0;
    for (let i = 1; i < refs.length; i++) {
      if (i < refs.length - 1 && (use.get(refs[i]!) ?? 0) < 2) continue;
      const seg = refs.slice(s, i + 1), pts = seg.flatMap((r) => o.pos.get(r)!); s = i;
      const elevated = kind === 'motorway' || (low ? low(pts, !!w.tags.bridge && w.tags.bridge !== 'no', w.tags.name) : w.tags.bridge === 'yes' && num(w.tags.layer) >= 1);
      for (const c of clipLine(pts, kind === 'motorway' ? FAR_REACH : REACH)) {
        const a = c.cutA ? fake-- : seg[0]!, b = c.cutB ? fake-- : seg[seg.length - 1]!;
        if (c.cutA) rim.add(a); if (c.cutB) rim.add(b);
        pos.set(a, [c.pts[0]!, c.pts[1]!]); pos.set(b, [c.pts[c.pts.length - 2]!, c.pts[c.pts.length - 1]!]);
        // the westbound Lake Shore viaduct over Spadina is one structure in the survey but only partly a "bridge" on the map
        const over = cls !== 'motorway' && /^Lake Shore/.test(w.tags.name ?? '') ? cutByField(c.pts, flyF) : [{ pts: c.pts, inside: false }];
        let from = a;
        over.forEach((q, k) => { const to = k === over.length - 1 ? b : fake--; if (k < over.length - 1) pos.set(to, [q.pts[q.pts.length - 2]!, q.pts[q.pts.length - 1]!]); raw.push({ a: from, b: to, pts: q.pts, tags: w.tags, rev: back, cls, oneway, elevated: elevated || q.inside, fly: q.inside, way: w.id }); from = to; });
      }
    }
  }
  // A bridge only counts as elevated when it passes over another street; Spadina over the railway is street level here.
  if (over) for (const l of over(raw)) console.log(`  ${l}`);
  if (low) return { raw, pos, rim }; // (there it is the other way round: what crosses the valley lies level with the streets, and the roads below are the ones with heights)
  const ground = raw.filter((r) => !r.elevated);
  const byWay = new Map<number, boolean>();
  for (const r of raw) if (r.elevated && !r.fly && r.cls !== 'motorway') {
    let over = byWay.get(r.way) ?? false;
    if (!over) for (const g of ground) { if (g.a === r.a || g.b === r.a || g.a === r.b || g.b === r.b) continue; if (crossing(r.pts, g.pts)) { over = true; break; } }
    byWay.set(r.way, over);
  }
  for (const r of raw) if (r.elevated && !r.fly && r.cls !== 'motorway' && !byWay.get(r.way)) r.elevated = false;
  return { raw, pos, rim };
}

/** Cut a line where it enters or leaves a surface; pieces shorter than 12 m join their neighbour. */
function cutByField(p: Line, f: Field): { pts: Line; inside: boolean }[] {
  const L = lineLen(p), n = Math.max(1, Math.round(L / 2)), flag = Array.from({ length: n + 1 }, (_, i) => { const q = pointAt(p, (L * i) / n); return f.inside(q.x, q.z); });
  const runs: { s0: number; s1: number; inside: boolean }[] = [];
  for (let i = 0; i <= n; i++) { const s = (L * i) / n, last = runs[runs.length - 1]; if (last && last.inside === flag[i]) last.s1 = s; else runs.push({ s0: last ? last.s1 : 0, s1: s, inside: flag[i]! }); }
  for (let i = 0; i < runs.length && runs.length > 1;) { if (runs[i]!.s1 - runs[i]!.s0 >= 12) { i++; continue; } if (i) runs[i - 1]!.s1 = runs[i]!.s1; else runs[1]!.s0 = runs[0]!.s0; runs.splice(i, 1); i = 0; }
  if (runs.length < 2) return [{ pts: p, inside: runs[0]?.inside ?? false }];
  return runs.map((r) => ({ pts: slice(p, r.s0, r.s1), inside: r.inside }));
}

export function crossing(p: Line, q: Line): [number, number] | null {
  for (let i = 2; i < p.length; i += 2) for (let j = 2; j < q.length; j += 2) {
    const ax = p[i - 2]!, az = p[i - 1]!, dx = p[i]! - ax, dz = p[i + 1]! - az, bx = q[j - 2]!, bz = q[j - 1]!, ex = q[j]! - bx, ez = q[j + 1]! - bz;
    const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((bx - ax) * ez - (bz - az) * ex) / den, u = ((bx - ax) * dz - (bz - az) * dx) / den;
    if (t > 0 && t < 1 && u > 0 && u < 1) return [ax + dx * t, az + dz * t];
  }
  return null;
}

// ---------------------------------------------------------------- build

class Union { p = new Map<number, number>(); find(a: number): number { let r = a; while ((this.p.get(r) ?? r) !== r) r = this.p.get(r)!; while (a !== r) { const n = this.p.get(a) ?? a; this.p.set(a, r); a = n; } return r; } join(a: number, b: number) { const x = this.find(a), y = this.find(b); if (x !== y) this.p.set(Math.max(x, y), Math.min(x, y)); } }

interface WEdge extends GEdge { dead?: boolean; /** length-weighted votes */ votes: Map<string, number>; oneway: boolean }

export async function buildGraph(o: Osm, sv: Survey): Promise<{ nodes: GNode[]; edges: GEdge[] }> {
  const { raw, pos, rim } = rawEdges(o, sv);
  const signals = await city('signal');
  const deg = new Map<number, number>();
  for (const r of raw) { deg.set(r.a, (deg.get(r.a) ?? 0) + 1); deg.set(r.b, (deg.get(r.b) ?? 0) + 1); }

  // --- which raw nodes are the same real intersection?
  const uf = new Union();
  const blob = new Map<number, number>();
  for (const [id, [x, z]] of pos) for (let i = 0; i < sv.crossF.length; i++) if (sv.crossF[i]!.inside(x, z)) { blob.set(id, i); break; }
  // Streets meeting at a raw node, slip lanes apart. The two crossings of a divided street share its name.
  const named = new Map<number, Set<string>>(), slipWay = (t: Tags) => !t.name || /_link$/.test(t.highway ?? '') || t.link === 'yes';
  const slips = new Set<number>(); for (const r of raw) if (!r.elevated && slipWay(r.tags)) { slips.add(r.a); slips.add(r.b); }
  for (const r of raw) if (!r.elevated && !slipWay(r.tags)) for (const id of [r.a, r.b]) (named.get(id) ?? named.set(id, new Set()).get(id)!).add(streetKey(r.tags.name!));
  const streetAt = new Map<number, Raw[]>(); for (const r of raw) if (!r.elevated) for (const id of [r.a, r.b]) (streetAt.get(id) ?? streetAt.set(id, []).get(id)!).push(r);
  const lights = signals.map((s) => s.pts![0]!), near = (id: number, x: number, z: number) => { const p = pos.get(id)!; return Math.hypot(p[0] - x, p[1] - z) < 32; };
  /** Where a street jogs: its two ends meet the other street a few houses apart, and one crossing for both would send whoever turns through the house on the corner (Carlton at Parliament Street). */
  const JOGS = [[-2759.6, 2772]] as const;
  /** A ramp of the parkway that runs on past the end of a short street: merged with the crossing at the other end of that street, it would make a bend towards it (Davies Avenue). */
  const everyAt = new Map<number, Raw[]>(); if (VALLEY) for (const r of raw) for (const id of [r.a, r.b]) (everyAt.get(id) ?? everyAt.set(id, []).get(id)!).push(r);
  const passes = (id: number): boolean => { const all = everyAt.get(id) ?? [], l = all.filter((r) => r.tags.highway === 'motorway_link'); if (l.length !== 2 || all.length !== 3) return false; const [p, q] = l.map((r) => { const o = r.a === id ? r.pts : reverse(r.pts), k = Math.min(o.length - 2, 4), dx = o[k]! - o[0]!, dz = o[k + 1]! - o[1]!, L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; }) as [number[], number[]]; return p[0]! * q[0]! + p[1]! * q[1]! < -0.85; };
  for (const r of raw) {
    if (r.elevated || r.a === r.b) continue;
    const own = streetKey(r.tags.name ?? ''), others = (id: number) => [...(named.get(id) ?? [])].filter((k) => k !== own), l = lineLen(r.pts), da = deg.get(r.a)! >= 3, db = deg.get(r.b)! >= 3, A = others(r.a), B = others(r.b);
    const real = (A.length || !slips.has(r.a)) && (B.length || !slips.has(r.b)); // not just a slip lane peeling off
    if (VALLEY && l > 6 && passes(r.a) !== passes(r.b)) { if (process.env.JOINS) console.log('ramp stays by itself', r.tags.name, l.toFixed(1), pos.get(passes(r.a) ? r.a : r.b)!.map((v) => v.toFixed(0)).join()); continue; }
    if (VALLEY && JOGS.some(([x, z]) => near(r.a, x, z) && near(r.b, x, z))) continue;
    if (da && db && l < (real ? 23 : 12)) uf.join(r.a, r.b);
    else if (l < 36 && deg.get(r.a)! >= 4 && deg.get(r.b)! >= 4 && lights.some(([x, z]) => near(r.a, x, z) && near(r.b, x, z))) uf.join(r.a, r.b); // both under the same set of lights
    else if (l < 9 && (da || db) && !rim.has(r.a) && !rim.has(r.b)) uf.join(r.a, r.b);
    // from one half of a divided street to the other, through any plain nodes in between
    const box = blob.get(r.a); if (box === undefined) continue;
    for (const [from, to] of [[r.a, r.b], [r.b, r.a]] as const) {
      const start = others(from); if (!start.length) continue;
      const seen = [from, to]; let cur = to, via: Raw = r, len = l;
      for (;;) {
        if (blob.get(cur) !== box || len > 48) break;
        if (others(cur).some((k) => start.includes(k))) { for (const id of seen) uf.join(from, id); break; }
        const next = (streetAt.get(cur) ?? []).filter((q) => q !== via && streetKey(q.tags.name ?? '') === own); if (next.length !== 1 || others(cur).length) break;
        via = next[0]!; len += lineLen(via.pts); cur = via.a === cur ? via.b : via.a; if (seen.includes(cur)) break; seen.push(cur);
      }
    }
  }

  // corner triangles that exist only on the map: where the survey has no island they are ordinary junctions
  for (const r of raw) {
    if (r.elevated || !slipWay(r.tags) || lineLen(r.pts) > 34 || deg.get(r.a)! < 3 || deg.get(r.b)! < 3) continue;
    for (const p of streetAt.get(r.a)!) for (const q of streetAt.get(r.b)!) {
      if (p === r || q === r || p === q || lineLen(p.pts) > 46 || lineLen(q.pts) > 46) continue;
      const top = p.a === r.a ? p.b : p.a; if (top !== (q.a === r.b ? q.b : q.a) || top === r.a || top === r.b || uf.find(top) === uf.find(r.a) && uf.find(top) === uf.find(r.b)) continue;
      const ring = [...r.pts, ...(q.a === r.b ? q.pts : reverse(q.pts)), ...(p.b === r.a ? p.pts : reverse(p.pts))], tri = new Field(polySet([[ring]]));
      let n = 0, out = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < ring.length; i += 2) { x0 = Math.min(x0, ring[i]!); x1 = Math.max(x1, ring[i]!); z0 = Math.min(z0, ring[i + 1]!); z1 = Math.max(z1, ring[i + 1]!); }
      for (let x = x0; x < x1; x += 0.7) for (let z = z0; z < z1; z += 0.7) if (tri.inside(x, z)) { n++; if (!sv.streetF.inside(x, z)) out++; }
      if (n > 12 && out < n * 0.05) { uf.join(r.a, r.b); uf.join(r.a, top); }
    }
  }

  // --- working graph on clusters
  const rep = (id: number) => uf.find(id);
  const cl = new Map<number, { x: number; z: number; n: number; rim: boolean }>();
  for (const [id, [x, z]] of pos) { const r = rep(id), c = cl.get(r); if (c) { c.x += x; c.z += z; c.n++; c.rim ||= rim.has(id); } else cl.set(r, { x, z, n: 1, rim: rim.has(id) }); }
  let E: WEdge[] = [];
  for (const r of raw) {
    const a = rep(r.a), b = rep(r.b), l = lineLen(r.pts);
    if (a === b && l < 70) continue;
    const [fwd, back] = laneCount(r.tags, r.cls, r.oneway);
    const key = JSON.stringify([fwd, back, r.cls]);
    E.push({ a, b, pts: r.pts, cls: r.cls, name: r.tags.name ?? '', fwd, back, width: 0, tram: false, bike: false, parking: [false, false], elevated: r.elevated, tags: r.tags, rev: r.rev, ways: [r.way], votes: new Map([[key, l]]), oneway: r.oneway, turn: [r.tags['turn:lanes:forward'] ?? r.tags['turn:lanes'], r.tags['turn:lanes:backward']] });
  }

  const flip = (e: WEdge): void => { [e.a, e.b] = [e.b, e.a]; e.pts = reverse(e.pts); e.rev = !e.rev; const v = new Map<string, number>(); for (const [k, l] of e.votes) { const [f, b, c] = JSON.parse(k) as [number, number, string]; v.set(JSON.stringify([b, f, c]), l); } e.votes = v; [e.fwd, e.back] = [e.back, e.fwd]; if (e.turn) e.turn = [e.turn[1], e.turn[0]]; };
  const settle = (e: WEdge): void => { let best = '', bl = -1; for (const [k, l] of e.votes) if (l > bl) { bl = l; best = k; } const [f, b, c] = JSON.parse(best) as [number, number, RoadClass]; e.fwd = f; e.back = b; e.cls = c; };
  const incident = (): Map<number, WEdge[]> => { const m = new Map<number, WEdge[]>(); for (const e of E) { (m.get(e.a) ?? m.set(e.a, []).get(e.a)!).push(e); (m.get(e.b) ?? m.set(e.b, []).get(e.b)!).push(e); } return m; };

  /** Merge the two edges meeting at every plain bend or attribute change. */
  const contract = (hold: Set<number>): void => {
    for (let again = true, last = false; again;) {
      again = false; let brief = 45; if (last) for (const es of incident().values()) if (es.length === 2 && es[0] !== es[1] && es.every((e) => e.elevated && e.cls === 'motorway') && es[0]!.fwd !== es[1]!.fwd && !es.every((e) => /Gardiner/.test(e.name))) brief = Math.min(brief, ...es.map((e) => lineLen(e.pts)));
      for (const [n, es] of incident()) {
        if (es.length !== 2 || hold.has(n) || cl.get(n)!.rim) continue;
        const [p, q] = es as [WEdge, WEdge];
        if (p === q || p.dead || q.dead || p.oneway !== q.oneway || p.elevated !== q.elevated) continue;
        // the expressway and its ramps gain and lose lanes along their way; only pieces of a few metres are not worth that, the shortest first
        if (p.elevated && q.elevated && p.cls === 'motorway' && q.cls === 'motorway' && p.fwd !== q.fwd && (!last || brief >= 45 || Math.min(lineLen(p.pts), lineLen(q.pts)) > brief + 1e-6 || (/Gardiner/.test(p.name) && /Gardiner/.test(q.name)))) continue;
        if (p.name && q.name && p.name !== q.name && !sameStreet(p.name, q.name) && !p.elevated) continue;
        if (p.oneway) { if (!((p.b === n && q.a === n) || (q.b === n && p.a === n))) continue; } else { if (p.b !== n) flip(p); if (q.a !== n) flip(q); }
        const [f, s] = p.b === n && (q.a === n) ? [p, q] : [q, p];
        if (f.a === s.b) continue; // would close a loop onto one node
        const v = new Map(f.votes); for (const [k, l] of s.votes) v.set(k, (v.get(k) ?? 0) + l);
        const lf = lineLen(f.pts), ls = lineLen(s.pts);
        const join = Math.hypot(f.pts[f.pts.length - 2]! - s.pts[0]!, f.pts[f.pts.length - 1]! - s.pts[1]!) < 0.05 ? s.pts.slice(2) : s.pts;
        const m: WEdge = { ...(lf >= ls ? f : s), a: f.a, b: s.b, pts: [...f.pts, ...join], votes: v, ways: [...f.ways, ...s.ways], name: lf >= ls ? f.name || s.name : s.name || f.name, turn: [s.turn?.[0], f.turn?.[1]] };
        settle(m); f.dead = s.dead = true;
        E = E.filter((e) => !e.dead); E.push(m); again = true;
        break;
      }
      if (!again && !last) again = last = true;
    }
  };
  contract(new Set());

  // --- one-way pairs with no median between them are one two-way street (underpasses, mostly)
  for (let again = true; again;) {
    again = false;
    outer: for (const e of E) for (const g of E) {
      if (e === g || !e.oneway || !g.oneway || e.elevated || g.elevated || e.a !== g.b || e.b !== g.a || !sameStreet(e.name, g.name)) continue;
      const ps = resample(e.pts, 4); let open = 0, n = 0, gap = 0;
      for (let i = 0; i < ps.length; i += 2) {
        const q = project(g.pts, ps[i]!, ps[i + 1]!); if (q.d < 0.5) continue;
        n++; gap += q.d; if (!hasMedian(sv.streetF, ps[i]!, ps[i + 1]!, q.x, q.z)) open++;
      }
      if (!n || gap / n > 16 || open < n * 0.8) continue;
      const rg = reverse(g.pts), mid: Line = [];
      for (let i = 0; i < ps.length; i += 2) { const q = project(rg, ps[i]!, ps[i + 1]!); mid.push((ps[i]! + q.x) / 2, (ps[i + 1]! + q.z) / 2); }
      const v = new Map<string, number>(); v.set(JSON.stringify([e.fwd, g.fwd, e.cls]), lineLen(e.pts));
      const m: WEdge = { ...e, pts: simplifyLine(mid, 0.1), fwd: e.fwd, back: g.fwd, oneway: false, votes: v, ways: [...e.ways, ...g.ways], turn: [e.turn?.[0], g.turn?.[0]] };
      e.dead = g.dead = true; E = E.filter((x) => !x.dead); E.push(m); again = true;
      break outer;
    }
  }
  contract(new Set());

  // --- U-turn gaps in a median are not intersections: let both carriageways run through
  {
    let next = Math.min(-1e6, ...cl.keys()) - 1;
    for (const [n, es] of incident()) {
      if (es.length !== 4 || cl.get(n)!.rim || es.some((e) => !e.oneway || e.elevated || e.a === e.b || !sameStreet(e.name, es[0]!.name))) continue;
      const ins = es.filter((e) => e.b === n), outs = es.filter((e) => e.a === n);
      if (ins.length !== 2) continue;
      const pair = ins.map((i) => outs.find((q) => Math.hypot(i.pts[i.pts.length - 2]! - q.pts[0]!, i.pts[i.pts.length - 1]! - q.pts[1]!) < 6));
      if (!pair[0] || !pair[1] || pair[0] === pair[1]) continue;
      ins.forEach((i, k) => { const id = next--; cl.set(id, { x: i.pts[i.pts.length - 2]!, z: i.pts[i.pts.length - 1]!, n: 1, rim: false }); i.b = id; pair[k]!.a = id; });
    }
  }
  contract(new Set());

  // --- prune: stubs, then everything the main network does not reach
  for (let again = true; again;) {
    again = false;
    for (const [n, es] of incident()) if (es.length === 1 && !cl.get(n)!.rim && !es[0]!.elevated && (lineLen(es[0]!.pts) < 28 || covered(es[0]!.pts, sv.streetF) < 0.5)) { es[0]!.dead = true; again = true; }
    if (again) { E = E.filter((e) => !e.dead); contract(new Set()); }
  }
  {
    const cu = new Union(), size = new Map<number, number>();
    for (const e of E) cu.join(e.a, e.b);
    for (const e of E) size.set(cu.find(e.a), (size.get(cu.find(e.a)) ?? 0) + lineLen(e.pts));
    const main = [...size].sort((a, b) => b[1] - a[1])[0]![0];
    E = E.filter((e) => cu.find(e.a) === main);
  }

  // --- numbering
  const id = new Map<number, number>(), nodes: GNode[] = [];
  const node = (r: number) => { let i = id.get(r); if (i === undefined) { const c = cl.get(r)!; i = nodes.length; id.set(r, i); nodes.push({ x: c.x / c.n, z: c.z / c.n, signal: false, edges: [], rim: c.rim, ground: false }); } return i; };
  E.sort((p, q) => cl.get(p.a)!.z / cl.get(p.a)!.n - cl.get(q.a)!.z / cl.get(q.a)!.n || cl.get(p.a)!.x / cl.get(p.a)!.n - cl.get(q.a)!.x / cl.get(q.a)!.n || p.ways[0]! - q.ways[0]!);
  const edges: GEdge[] = E.map((e) => ({ a: node(e.a), b: node(e.b), pts: e.pts, cls: e.cls, name: e.name, fwd: e.fwd, back: e.back, width: 0, tram: false, bike: false, parking: [false, false], elevated: e.elevated, tags: e.tags, rev: e.rev, ways: e.ways, turn: e.turn }));
  edges.forEach((e, i) => { nodes[e.a]!.edges.push(i); if (e.b !== e.a) nodes[e.b]!.edges.push(i); });
  for (const n of nodes) n.ground = n.edges.some((i) => !edges[i]!.elevated);
  // short links between two street-level junctions are street, whatever the map calls them
  for (const e of edges) if (e.elevated && e.cls === 'motorway' && nodes[e.a]!.ground && nodes[e.b]!.ground && lineLen(e.pts) < 80) { e.elevated = false; e.cls = 'primary'; }
  // nobody drives into a one-way dead end: such stubs work both ways
  for (const n of nodes) if (n.edges.length === 1 && !n.rim) { const e = edges[n.edges[0]!]!; if (!e.elevated && !e.back) e.back = 1; }

  // --- signals: the City lists one point per signalised intersection
  const pg = new PointGrid<number>(40);
  nodes.forEach((n, i) => { if (n.ground && !n.rim) pg.add(n.x, n.z, i); });
  const missed: Missed[] = [], streets = nodes.map((n) => new Set(n.edges.map((k) => nameKey(edges[k]!.name))));
  for (const s of signals) {
    const [x, z] = s.pts![0]!, main = nameKey(s.props.MAIN_STREET ?? ''), cross = nameKey(s.props.SIDE1_STREET ?? ''), px = s.props.PX!;
    if (beyond(x, z) > REACH) continue;
    const near = [...pg.within(x, z, 32)].map((q) => ({ v: q.v, d: q.d - (nodes[q.v]!.edges.length > 2 ? 6 : 0), names: (streets[q.v]!.has(main) ? 1 : 0) + (streets[q.v]!.has(cross) ? 1 : 0) })).sort((p, q) => p.d - q.d || p.v - q.v);
    // a few records have the wrong coordinates (Jarvis and Front is listed two blocks away): trust the names then
    const by = near.find((q) => q.names === 2), far = by || near.some((q) => q.names) || s.props.MIDBLOCK_ROUTE || edges.some((e) => !e.elevated && nameKey(e.name) === main && project(e.pts, x, z).d < 16) ? undefined : nodes.map((n, i) => ({ v: i, d: Math.hypot(n.x - x, n.z - z) })).filter((q) => q.d < 400 && nodes[q.v]!.ground && !nodes[q.v]!.rim && main && cross && streets[q.v]!.has(main) && streets[q.v]!.has(cross)).sort((p, q) => p.d - q.d)[0];
    const hit = far ? [far] : by && near[0]!.v !== by.v ? [near[0]!, by] : near.slice(0, 1);
    for (const h of hit) { nodes[h.v]!.signal = true; nodes[h.v]!.px = px; }
    for (const [hx, hz] of HALVES[Number(px)] ?? []) for (const q of pg.within(hx, hz, 8)) { nodes[q.v]!.signal = true; nodes[q.v]!.px = px; }
    if (!hit.length) missed.push({ x, z, px: `${px} ${s.props.MAIN_STREET}/${s.props.SIDE1_STREET}` });
  }
  return splitForSignals(nodes, edges, missed, crossingLines(o));
}

interface Missed { x: number; z: number; px: string }
/** "MC CAUL ST", "McCaul Street" and "Lower Jarvis Street", "JARVIS ST" are the same names. */
const FILLER = new Set('ST AVE BLVD RD CRES CRT CT SQ LN DR PL STREET AVENUE BOULEVARD ROAD CRESCENT COURT SQUARE LANE DRIVE PLACE E W N S EAST WEST NORTH SOUTH LOWER THE'.split(' '));
const nameKey = (s: string): string => s.toUpperCase().replace(/[.']/g, '').split(/[\s-]+/).filter((t) => t && !FILLER.has(t)).join('');

/**
 * Signals away from any intersection are mid-block pedestrian crossings: they get a node of their own. On a divided street
 * that node, like the one of a side street with lights, takes in both carriageways: one signal, one crosswalk.
 */
function splitForSignals(nodes: GNode[], edges: GEdge[], missed: Missed[], crossings: Line[]): { nodes: GNode[]; edges: GEdge[] } {
  /** Cut an edge in two at a node. */
  const cut = (i: number, s: number, ni: number): void => {
    const e = edges[i]!, L = lineLen(e.pts), j = edges.length, old = e.b;
    edges.push({ ...e, a: ni, pts: slice(e.pts, s, L), turn: [e.turn?.[0], undefined], ways: e.ways.slice(), parking: [false, false] });
    e.pts = slice(e.pts, 0, s); e.turn = [undefined, e.turn?.[1]]; e.b = ni;
    nodes[old]!.edges = nodes[old]!.edges.flatMap((k) => (k === i ? (e.a === old ? [i, j] : [j]) : [k]));
    nodes[ni]!.edges.push(i, j);
  };
  /** The other half of a divided street, abreast of a point on this one. */
  const twinAt = (i: number, x: number, z: number, flow: { dx: number; dz: number }, clear: number): { i: number; s: number } | null => {
    let hit = -1, hs = 0, hd = 34;
    edges.forEach((e, k) => { if (k === i || e.elevated || e.back || !e.name || !sameStreet(e.name, edges[i]!.name)) return; const q = project(e.pts, x, z), L = lineLen(e.pts), d = pointAt(e.pts, q.s); if (q.s > clear && q.s < L - clear && q.d < hd && d.dx * flow.dx + d.dz * flow.dz < -0.8) { hit = k; hs = q.s; hd = q.d; } });
    return hit < 0 ? null : { i: hit, s: hs };
  };
  for (const m of missed) {
    const hits: { i: number; s: number; d: number }[] = [];
    edges.forEach((e, i) => { if (e.elevated) return; const q = project(e.pts, m.x, m.z), L = lineLen(e.pts); if (q.d < 14 && q.s > 24 && q.s < L - 24) hits.push({ i, s: q.s, d: q.d }); });
    hits.sort((a, b) => a.d - b.d);
    const h = hits[0]; if (!h) { console.log(`  signal ${m.px} at ${m.x.toFixed(0)},${m.z.toFixed(0)}: no street found`); continue; }
    const e = edges[h.i]!;
    // the crosswalk itself is usually on the map
    let best = 12; const s0 = h.s;
    for (const c of crossings) {
      const n = c.length, u = Math.hypot(c[2]! - c[0]!, c[3]! - c[1]!) || 1, v = Math.hypot(c[n - 2]! - c[n - 4]!, c[n - 1]! - c[n - 3]!) || 1;
      const x = crossing(e.pts, [c[0]! - ((c[2]! - c[0]!) / u) * 2, c[1]! - ((c[3]! - c[1]!) / u) * 2, ...c, c[n - 2]! + ((c[n - 2]! - c[n - 4]!) / v) * 2, c[n - 1]! + ((c[n - 1]! - c[n - 3]!) / v) * 2]);
      if (x) { const s = project(e.pts, x[0], x[1]).s; if (Math.abs(s - s0) < best) { best = Math.abs(s - s0); h.s = s; } }
    }
    const p = pointAt(e.pts, h.s), tw = e.back ? null : twinAt(h.i, p.x, p.z, p, 14), ni = nodes.length;
    nodes.push({ x: p.x, z: p.z, signal: true, edges: [], rim: false, ground: true, px: m.px });
    cut(h.i, h.s, ni); if (tw) cut(tw.i, tw.s, ni);
  }
  // a side street with lights meets one half of a divided street: the lights stop the other half as well
  for (let ni = 0, have = nodes.length; ni < have; ni++) {
    const n = nodes[ni]!; if (!n.signal || n.edges.length !== 3) continue;
    const one = n.edges.filter((k) => !edges[k]!.elevated && !edges[k]!.back && edges[k]!.name), main = one.find((k) => one.some((q) => q !== k && sameStreet(edges[q]!.name, edges[k]!.name))); if (main === undefined) continue;
    const e = edges[main]!, tw = twinAt(main, n.x, n.z, pointAt(e.pts, e.b === ni ? lineLen(e.pts) : 0), 14);
    if (tw && !n.edges.includes(tw.i)) cut(tw.i, tw.s, ni);
  }
  return { nodes, edges };
}

const covered = (p: Line, f: Field): number => { const q = resample(p, 4); let n = 0; for (let i = 0; i < q.length; i += 2) if (f.inside(q[i]!, q[i + 1]!)) n++; return n / (q.length / 2); };
const streetKey = (s: string): string => s.replace(/ (East|West|North|South)$/, '').replace(/^Lower /, '');
export const sameStreet = (a: string, b: string): boolean => streetKey(a) === streetKey(b);

/** Does one-way street g run against e, abreast of its middle? */
export function opposed(g: { pts: Line }, e: { pts: Line }): boolean { const p = pointAt(e.pts, lineLen(e.pts) / 2), q = project(g.pts, p.x, p.z), t = pointAt(g.pts, q.s); return q.d < 45 && p.dx * t.dx + p.dz * t.dz < -0.7 && Math.abs((q.x - p.x) * p.dx + (q.z - p.z) * p.dz) < 6; }

/** Is there a kerbed island on the straight line between two carriageway points? */
function hasMedian(f: Field, ax: number, az: number, bx: number, bz: number): boolean {
  const l = Math.hypot(bx - ax, bz - az), n = Math.max(3, Math.ceil(l / 0.4));
  let out = 0;
  for (let i = 1; i < n; i++) if (!f.inside(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) out++;
  return out * (l / n) > 0.35;
}

/**
 * A few streets that are one two-way line on the map have a thin raised island in the survey (Lower Jarvis, York at Queens
 * Quay, the loading island on Queen at Spadina). Lanes would run straight through it: pave it over.
 */
export function openMedians(g: { nodes: GNode[]; edges: GEdge[] }, sv: Survey): number {
  const f = sv.streetF, gaps: Line[] = [];
  g.edges.forEach((e, i) => {
    if (e.elevated || !e.back) return;
    const L = lineLen(e.pts), own: Line[] = [];
    for (let q = 8; q < L - 8; q += 2) {
      const p = pointAt(e.pts, q);
      if (!f.inside(p.x, p.z)) { // the line itself runs along the island
        const l = f.ray(p.x, p.z, p.dz, -p.dx, 3), r = f.ray(p.x, p.z, -p.dz, p.dx, 3); if (l >= 3 || r >= 3) continue;
        const wl = f.ray(p.x + p.dz * (l + 0.05), p.z - p.dx * (l + 0.05), p.dz, -p.dx, 14), wr = f.ray(p.x - p.dz * (r + 0.05), p.z + p.dx * (r + 0.05), -p.dz, p.dx, 14); if (wl < 2.4 || wr < 2.4 || wl >= 14 || wr >= 14) continue;
        own.push([p.x + p.dz * (l + 0.2), p.z - p.dx * (l + 0.2), p.x - p.dz * (r + 0.2), p.z + p.dx * (r + 0.2)]); continue;
      }
      for (const sd of [-1, 1]) {
        const ax = -p.dz * sd, az = p.dx * sd, d = f.ray(p.x, p.z, ax, az, 9); if (d >= 9) continue;
        let t = d + 0.15; while (t < d + 4 && !f.inside(p.x + ax * t, p.z + az * t)) t += 0.15; if (t >= d + 4 || t < d + 0.3) continue;
        const w = f.ray(p.x + ax * (t + 0.05), p.z + az * (t + 0.05), ax, az, 12); if (w < 2.4 || w >= 12) continue;
        const mx = p.x + ax * (t + w / 2), mz = p.z + az * (t + w / 2); if (g.edges.some((o, k) => k !== i && !o.elevated && project(o.pts, mx, mz).d < w / 2 + 0.3)) continue;
        own.push([p.x + ax * (d - 0.2), p.z + az * (d - 0.2), p.x + ax * (t + 0.2), p.z + az * (t + 0.2)]);
      }
    }
    if (own.length >= 3) gaps.push(...own);
  });
  if (!gaps.length) return 0;
  const hit = buffer(gaps, 0.5, 'butt'), fill = pieces(diff(closing(sv.street, 2.2), sv.street)).filter((p) => { const a = setArea(p); return a > 1 && a < 220 && setArea(inter(p, hit)) > 0.2; });
  sv.street = closing(union(sv.street, ...fill, hit), 0.15); sv.streetF = new Field(sv.street);
  return fill.length;
}

// ---------------------------------------------------------------- measuring against the kerbs

/** Where an edge meets a node. Distances run from the node along the finished pts. */
export interface Mouth {
  /** Junction mouth (kerb line of the crossed street) and crosswalk centre. */ box: number; walk: number;
  /** Middle of the crosswalk. */ c: [number, number];
  /** Kerb points of the crosswalk axis, on the left / right looking away from the node. */ L: [number, number]; R: [number, number];
  /** Away from the node. */ dx: number; dz: number;
  /** Is the edge wide open here (no kerbs found)? */ loose: boolean;
  /** Placed on a crossing that is on the map. */ mapped: boolean;
}
/** end: dead end or map rim · bend: two ends that simply continue · split: a street dividing around a median · mid: signalised mid-block crossing · cross: a real intersection */
export type NodeKind = 'end' | 'bend' | 'split' | 'mid' | 'cross';
export interface Network { nodes: GNode[]; edges: GEdge[]; kind: NodeKind[]; /** [at a, at b] */ mouths: [Mouth | null, Mouth | null][]; /** edges the survey does not cover */ bare: Set<number> }

const LANE = 3.2;
export const defaultWidth = (e: { fwd: number; back: number; cls: RoadClass }): number => Math.max(e.back ? 6.4 : 5, (e.fwd + e.back) * (e.cls === 'motorway' ? 3.6 : LANE) + (e.cls === 'motorway' ? 2.2 : 0.4));

/** Middle of the two streetcar tracks near a point, if there are two. */
type TrackMid = (x: number, z: number, dx: number, dz: number) => number | null;
/** Distance to the nearest streetcar track running alongside, looking in direction n from a point heading d. */
type TrackSide = (x: number, z: number, dx: number, dz: number, nx: number, nz: number) => number;

/** Do two edges run between the same two nodes? A one-way street that does so beside one with streetcars is their kerb lane, led round the far side of a platform (College Street at Spadina Avenue). */
export const abreast = (e: GEdge, g: GEdge): boolean => e !== g && !e.elevated && !g.elevated && ((e.a === g.a && e.b === g.b) || (e.a === g.b && e.b === g.a));

export function measure(g: { nodes: GNode[]; edges: GEdge[] }, sv: Survey, track: TrackMid, beside: TrackSide, crossings: Line[]): Network {
  const { nodes, edges } = g, f = sv.streetF, crossF = new Field(offset(sv.cross, 0.6, 'miter'));
  const bare = new Set<number>(), mouths: [Mouth | null, Mouth | null][] = edges.map(() => [null, null]);
  /** Streets with streetcars whose kerb lane on one side is an edge of its own: the tracks are not in their middle, and the two directions differ. */ const parted = new Set(edges.filter((e) => e.tram && edges.some((q) => !q.tram && !q.back && abreast(e, q))));

  // expressway and ramps: centre them on the surveyed deck where it is theirs alone
  const rampF = new Field(sv.ramps), flyF = new Field(sv.flyover);
  const onDeck = (e: GEdge): void => {
    e.width = defaultWidth(e);
    const F = e.cls === 'motorway' ? rampF : flyF, P = resample(simplifyLine(e.pts, 0.05), 4), n = P.length / 2, off: number[] = [], wide: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), dx = P[b * 2]! - P[a * 2]!, dz = P[b * 2 + 1]! - P[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1, x = P[i * 2]!, z = P[i * 2 + 1]!;
      off.push(NaN); if (!F.inside(x, z)) continue;
      const L = F.ray(x, z, dz / l, -dx / l, 12), R = F.ray(x, z, -dz / l, dx / l, 12); if (L + R > e.width + 7) continue;
      off[i] = clamp((R - L) / 2, -3, 3); wide.push(L + R);
    }
    if (wide.length < 4) { e.pts = simplifyLine(e.pts, 0.2); return; }
    e.width = clamp(Math.round(quantile(wide, 0.4) * 10) / 10, e.width - 0.6, e.width + 3.5);
    const Q: Line = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), dx = P[b * 2]! - P[a * 2]!, dz = P[b * 2 + 1]! - P[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1;
      let s = 0, c = 0; for (let k = -5; k <= 5; k++) { const v = off[i + k]; if (v !== undefined && !Number.isNaN(v)) { s += v * (6 - Math.abs(k)); c += 6 - Math.abs(k); } }
      const o = c ? s / c : 0; Q.push(P[i * 2]! - (dz / l) * o, P[i * 2 + 1]! + (dx / l) * o);
    }
    e.pts = simplifyLine(Q, 0.12);
  };
  const link = (e: GEdge) => !e.back && (!e.name || /_link$/.test(e.tags.highway ?? '') || e.tags.link === 'yes');
  const later: number[] = [];
  edges.forEach((e, ei) => {
    if (e.elevated) { onDeck(e); return; }
    const P = resample(simplifyLine(e.pts, 0.05), 3), n = P.length / 2;
    const nx: number[] = [], nz: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), dx = P[b * 2]! - P[a * 2]!, dz = P[b * 2 + 1]! - P[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1;
      nx.push(-dz / l); nz.push(dx / l);
    }
    const share = covered(P, f), twins = e.back || !e.name ? [] : edges.filter((g) => g !== e && !g.elevated && !g.back && sameStreet(g.name, e.name) && opposed(g, e)), twin = twins.length > 0;
    const joins = [...new Set([...nodes[e.a]!.edges, ...nodes[e.b]!.edges])].filter((k) => k !== ei && !twins.includes(edges[k]!) && (link(edges[k]!) || link(e) || edges[k]!.cls === 'motorway')).map((k) => ({ g: edges[k]!, k: (e.fwd + e.back) / (e.fwd + e.back + edges[k]!.fwd + edges[k]!.back) }));
    const probe = (inside: boolean): { L: number[]; R: number[]; good: number[]; W0: number } => {
      const L = new Array<number>(n).fill(NaN), R = new Array<number>(n).fill(NaN);
      for (let i = 0; i < n; i++) {
        const x = P[i * 2]!, z = P[i * 2 + 1]!;
        if (!inside && crossF.inside(x, z)) continue;
        if (f.inside(x, z)) {
          let l = f.ray(x, z, -nx[i]!, -nz[i]!, 24), r = f.ray(x, z, nx[i]!, nz[i]!, 24);
          // where nothing separates the two directions, each half ends in the middle between them
          for (const g of twins) { const q = project(g.pts, x, z); if (q.d > 0.5 && q.d < 24 && Math.abs((q.x - x) * nz[i]! - (q.z - z) * nx[i]!) < 1.5 && !hasMedian(f, x, z, q.x, q.z)) { if ((q.x - x) * nx[i]! + (q.z - z) * nz[i]! > 0) r = Math.min(r, q.d / 2); else l = Math.min(l, q.d / 2); } }
          // lanes of a ramp or slip road that joins here have their share of the asphalt
          for (const { g, k } of joins) {
            const q = project(g.pts, x, z); if (q.d < 1.5 || q.d > 20 || Math.abs((q.x - x) * nz[i]! - (q.z - z) * nx[i]!) > 1.5) continue;
            const t = pointAt(g.pts, q.s); if (Math.abs(t.dx * nz[i]! - t.dz * nx[i]!) < 0.93 || hasMedian(f, x, z, q.x, q.z)) continue;
            if ((q.x - x) * nx[i]! + (q.z - z) * nz[i]! > 0) r = Math.min(r, q.d * k); else l = Math.min(l, q.d * k);
          }
          // a streetcar reservation without a kerb is not theirs either
          if (!e.rails) { l = Math.min(l, beside(x, z, nz[i]!, -nx[i]!, -nx[i]!, -nz[i]!) - 1.7); r = Math.min(r, beside(x, z, nz[i]!, -nx[i]!, nx[i]!, nz[i]!) - 1.7); }
          if (l < 24 && r < 24 && l + r > 2.5) { L[i] = l; R[i] = r; }
        }
        else for (const s of [1, -1]) { // centreline drawn on the kerb or the median: step into the carriageway
          const d = f.ray(x, z, nx[i]! * s, nz[i]! * s, 5); if (d > 5) continue;
          const far = f.ray(x + nx[i]! * s * (d + 0.05), z + nz[i]! * s * (d + 0.05), nx[i]! * s, nz[i]! * s, 24); if (far > 24 || far < 3) continue;
          const near = -d, lim = d + 0.05 + far; if (s > 0) { L[i] = near; R[i] = lim; } else { R[i] = near; L[i] = lim; } break;
        }
      }
      // streets change width along the way: judge each cross-section against its neighbours, not against the whole street
      const idx = [...L.keys()].filter((i) => !Number.isNaN(L[i]!)), wide = (i: number) => L[i]! + R[i]!, W0 = quantile(idx.map(wide), 0.4);
      return { L, R, W0, good: idx.filter((i) => { const m = quantile(idx.filter((k) => Math.abs(k - i) <= 9).map(wide), 0.4), w = wide(i); return w > m * 0.75 && w < m * 1.3 && w < W0 * 2.2; }) };
    };
    let q = probe(false);
    const poor = () => q.good.length < 3 || q.good.length < n * 0.2 || q.W0 < 3.4;
    if (poor() && share > 0.7) q = probe(true); // the whole piece lies inside a surveyed intersection
    if (poor()) {
      e.pts = simplifyLine(P, 0.1); e.width = 0;
      if (share > 0.7) later.push(ei); else { bare.add(ei); e.width = defaultWidth(e); }
      return;
    }
    const { L, R, good } = q, slip = link(e);
    // sideways shift from the mapped line to the middle of the kerbs (or of the tracks), smoothed along the street
    const off = new Array<number>(n).fill(NaN), half: number[] = [];
    for (const i of good) {
      let c = (R[i]! - L[i]!) / 2;
      if (e.tram && !parted.has(e)) { const t = track(P[i * 2]!, P[i * 2 + 1]!, nz[i]!, -nx[i]!); if (t !== null && Math.abs(t - c) < 4) c = t; }
      off[i] = c; half.push(Math.min(R[i]! - c, L[i]! + c));
    }
    // where a kerb lane parts from the tracks, before the platform begins, both keep as far from the tracks and from the kerb as beside it, instead of drawing together at the point where the map parts them
    const outer = !parted.has(e) && edges.some((q) => parted.has(q) && abreast(e, q)), exact = outer || parted.has(e);
    if (outer) { const w = median(good.map((i) => (R[i]! + L[i]!) / 2)); for (let i = 0; i < n; i++) if (Number.isNaN(off[i]!) && !Number.isNaN(R[i]!)) off[i] = R[i]! - w; }
    else if (exact) { const t = Array.from({ length: n }, (_, i) => (crossF.inside(P[i * 2]!, P[i * 2 + 1]!) ? null : track(P[i * 2]!, P[i * 2 + 1]!, nz[i]!, -nx[i]!))), by = median(good.flatMap((i) => (t[i] === null ? [] : [t[i]! - off[i]!]))); t.forEach((q, i) => { if (q !== null) off[i] = q - by; }); }
    const med = new Array<number>(n), K = 5;
    for (let i = 0; i < n; i++) {
      let win: number[] = [];
      for (let k = K; !win.length && k < n + K; k += K) win = off.slice(Math.max(0, i - k), i + k + 1).filter((v) => !Number.isNaN(v));
      med[i] = win.length ? median(win) : 0;
    }
    const top = slip ? 1.2 : 6;
    const sm = med.map((_, i) => { let s = 0, c = 0; for (let k = -4; k <= 4; k++) { const v = med[i + k]; if (v !== undefined) { const w = 5 - Math.abs(k); s += v * w; c += w; } } return clamp(s / c, -top, top); });
    // true middles where they were measured, the smoothed shift elsewhere; then iron out what is left
    const C: Line = [], Q: Line = [];
    for (let i = 0; i < n; i++) { const o = !Number.isNaN(off[i]!) && (exact || Math.abs(off[i]! - med[i]!) < 1.6) ? clamp(off[i]!, -top, top) : sm[i]!; C.push(P[i * 2]! + nx[i]! * o, P[i * 2 + 1]! + nz[i]! * o); }
    for (let i = 0; i < n; i++) { let x = 0, z = 0, c = 0; const h = Math.min(3, i, n - 1 - i); for (let k = -h; k <= h; k++) { const w = 4 - Math.abs(k); x += C[(i + k) * 2]! * w; z += C[(i + k) * 2 + 1]! * w; c += w; } Q.push(x / c, z / c); }
    // the halves of a divided street are drawn converging on one junction node: run them straight on instead
    if (twin && !slip) for (const end of [0, 1]) {
      const ix = (i: number) => (end ? n - 1 - i : i), first = end ? n - 1 - good[good.length - 1]! : good[0]!, far = first + 6;
      if (first < 1 || first > 14 || far > n - 2) continue;
      const ax = Q[ix(first) * 2]!, az = Q[ix(first) * 2 + 1]!, dx = ax - Q[ix(far) * 2]!, dz = az - Q[ix(far) * 2 + 1]!, l = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < first; i++) { const s = (first - i) * 3; Q[ix(i) * 2] = ax + (dx / l) * s; Q[ix(i) * 2 + 1] = az + (dz / l) * s; }
    }
    e.pts = simplifyLine(Q, 0.12);
    const wide = quantile(half, 0.35), slim = quantile(half, 0.18); e.width = Math.round((wide - slim > 0.6 && half.length > 40 ? slim : wide) * 2 * 10) / 10; // (a long block that is narrower over a part of its length, like Queens Quay before Yonge Street: nobody rides on the sidewalk there)
    if (slip) e.width = Math.min(e.width, e.fwd * 3.8 + 1.6);
  });
  // pieces inside an intersection are as wide as the same street next door
  for (const ei of later) { const e = edges[ei]!; const next = [e.a, e.b].flatMap((n) => nodes[n]!.edges).filter((k) => k !== ei && edges[k]!.width > 0 && !edges[k]!.elevated && sameStreet(edges[k]!.name, e.name) && (edges[k]!.back > 0) === (e.back > 0)); e.width = next.length ? Math.min(...next.map((k) => edges[k]!.width)) : defaultWidth(e); }
  for (const e of edges) {
    if (e.elevated) continue;
    if (e.tram && e.back && e.fwd && !parted.has(e)) e.fwd = e.back = e.width >= 11 ? 2 : 1; // the inner lanes are the track lanes
    while ((e.fwd + e.back) * 2.85 > e.width && e.fwd + e.back > (e.back ? 2 : 1)) { if (e.fwd >= e.back) e.fwd--; else e.back--; }
    e.width = Math.max(e.width, (e.fwd + e.back) * 2.55);
  }

  // --- what kind of node is it? Count the directions streets leave in; the two halves of a divided street are one.
  const out = (ei: number, end: 0 | 1, s = 14): [number, number] => { const e = edges[ei]!, q = end ? reverse(e.pts) : e.pts, a = pointAt(q, Math.min(6, lineLen(q) * 0.3)), b = pointAt(q, Math.min(6 + s, lineLen(q) * 0.8)), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };
  const kind: NodeKind[] = nodes.map((n, ni) => {
    if (n.rim || n.edges.length < 2) return 'end';
    if (n.edges.length === 2 && edges[n.edges[0]!] !== edges[n.edges[1]!]) return n.signal ? 'mid' : 'bend';
    const arms: [number, number, string][] = [];
    for (const ei of n.edges) { const e = edges[ei]!; if (e.elevated) continue; for (const end of [0, 1] as const) if ((end ? e.b : e.a) === ni) { const d = out(ei, end); if (!arms.some((a) => a[0] * d[0] + a[1] * d[1] > (sameStreet(a[2], e.name) ? 0.8 : 0.88))) arms.push([...d, e.name]); } }
    return arms.length >= 3 ? 'cross' : n.signal ? 'mid' : 'split';
  });

  // --- the middle of a junction is where its streets' lines meet; every street starts abreast of it
  const meetAt = (ni: number, near: (ei: number, end: 0 | 1) => number, len: number, limit: number): { x: number; z: number } | null => {
    let axx = 0, axz = 0, azz = 0, bx = 0, bz = 0, mx = 0, mz = 0, c = 0;
    for (const ei of new Set(nodes[ni]!.edges)) {
      const e = edges[ei]!; if (e.elevated) continue;
      for (const end of [0, 1] as const) if ((end ? e.b : e.a) === ni) {
        const q = end ? reverse(e.pts) : e.pts, L = lineLen(q), s = Math.min(near(ei, end), L * 0.4), p = pointAt(q, s), r = pointAt(q, Math.min(s + len, L * 0.8)), l = Math.hypot(r.x - p.x, r.z - p.z) || 1;
        const ux = -(r.z - p.z) / l, uz = (r.x - p.x) / l, d = ux * p.x + uz * p.z, w = Math.min(1.5, 0.5 + L / 60);
        axx += w * ux * ux; axz += w * ux * uz; azz += w * uz * uz; bx += w * ux * d; bz += w * uz * d;
        const z0 = pointAt(q, 0); mx += z0.x; mz += z0.z; c++;
      }
    }
    if (!c) return null;
    mx /= c; mz /= c;
    const k = 0.03; axx += k; azz += k; bx += k * mx; bz += k * mz;
    const det = axx * azz - axz * axz; let x = (bx * azz - bz * axz) / det, z = (axx * bz - axz * bx) / det;
    const d = Math.hypot(x - mx, z - mz); if (d > limit) { x = mx + ((x - mx) * limit) / d; z = mz + ((z - mz) * limit) / d; }
    return { x, z };
  };
  nodes.forEach((n, ni) => { if (kind[ni] === 'cross' && !n.rim) { const c = meetAt(ni, () => 7, 12, 14); if (c) { n.x = c.x; n.z = c.z; } } });
  edges.forEach((e) => {
    if (e.elevated) return;
    for (const end of [0, 1] as const) {
      const ni = end ? e.b : e.a, n = nodes[ni]!; if (kind[ni] !== 'cross') continue;
      const q = end ? reverse(e.pts) : e.pts, L = lineLen(q), a = pointAt(q, 0.5), b = pointAt(q, Math.min(7, L * 0.5)), l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 1) continue;
      const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, t = (q[0]! - n.x) * dx + (q[1]! - n.z) * dz;
      const p = t > 1 && t < 40 ? [q[0]! - dx * t, q[1]! - dz * t, ...q] : t < -1 && -t < L * 0.4 ? slice(q, project(q, n.x, n.z).s, L) : null;
      if (p && p.length >= 4) e.pts = end ? reverse(p) : p;
    }
  });

  // --- crosswalk lines and junction mouths
  const cgrid = new PointGrid<number>(12);
  crossings.forEach((c, i) => { const q = resample(c, 4); for (let k = 0; k < q.length; k += 2) cgrid.add(q[k]!, q[k + 1]!, i); });
  edges.forEach((e, ei) => {
    if (e.elevated) return;
    const len = lineLen(e.pts);
    for (const end of [0, 1] as const) {
      const ni = end ? e.b : e.a, n = nodes[ni]!, k = kind[ni]!;
      if (k === 'end' || k === 'bend') continue;
      if (k === 'split') { const q = end ? reverse(e.pts) : e.pts, p = pointAt(q, 2), h = e.width / 2; mouths[ei]![end] = { box: 2, walk: 2, c: [p.x, p.z], L: [p.x + p.dz * h, p.z - p.dx * h], R: [p.x - p.dz * h, p.z + p.dx * h], dx: p.dx, dz: p.dz, loose: true, mapped: false }; continue; }
      const line = end ? reverse(e.pts) : e.pts; let from = 0;
      if (k === 'cross') for (const qi of n.edges) {
        const q = edges[qi]!; if (qi === ei || q.elevated || q.cls === 'pedestrian' || sameStreet(q.name, e.name)) continue;
        for (const qe of [0, 1] as const) if ((qe ? q.b : q.a) === ni) {
          // the carriageway's own line, well clear of the junction, carried on across this street
          const ql = qe ? reverse(q.pts) : q.pts, qL = lineLen(ql), s1 = Math.min(24, qL * 0.5), a = pointAt(ql, s1), b = pointAt(ql, Math.min(s1 + 8, qL * 0.9)), l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 2) continue;
          const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; if (Math.abs((n.x - a.x) * -dz + (n.z - a.z) * dx) < 8) continue;
          const hit = crossing(slice(line, 0, Math.min(45, len * 0.45)), [a.x + dx * 5, a.z + dz * 5, a.x - dx * 60, a.z - dz * 60]); if (!hit) continue;
          const at = project(line, hit[0], hit[1]).s, t = pointAt(line, at); if (Math.abs(t.dx * dz - t.dz * dx) > 0.6) from = Math.max(from, at + q.width / 2 - 0.5);
        }
      }
      mouths[ei]![end] = mouthOf(line, e.width, len, k !== 'cross', from, bare.has(ei) ? null : f, crossings, cgrid, () => {
        let h = 4; for (const q of n.edges) if (q !== ei && !edges[q]!.elevated && !sameStreet(edges[q]!.name, e.name)) h = Math.max(h, edges[q]!.width / 2); return h + 3;
      });
    }
    // the two ends must not overlap
    const [a, b] = mouths[ei]!;
    if (a && b && a.walk + b.walk + 5 > len) { const k = Math.max(0.2, (len - 5) / (a.walk + b.walk)); for (const m of [a, b]) { m.walk *= k; m.box = Math.min(m.box, m.walk * 0.7); } }
  });

  // --- final node positions
  nodes.forEach((n, ni) => {
    if (n.rim || !n.ground) return;
    if (kind[ni] === 'split') { // the undivided side decides where a street parts
      const trunk = n.edges.filter((ei) => !edges[ei]!.elevated).sort((p, q) => edges[q]!.back - edges[p]!.back || edges[q]!.fwd + edges[q]!.back - edges[p]!.fwd - edges[p]!.back || p - q)[0]!, t = edges[trunk]!, q = pointAt(t.pts, t.b === ni ? lineLen(t.pts) : 0); n.x = q.x; n.z = q.z; return;
    }
    if (kind[ni] !== 'cross') { // lines that simply carry on (or run side by side) have no useful meeting point: take the middle of their ends
      let x = 0, z = 0, c = 0; for (const ei of new Set(n.edges)) { const e = edges[ei]!; if (e.elevated) continue; for (const end of [0, 1] as const) if ((end ? e.b : e.a) === ni) { const q = pointAt(e.pts, end ? lineLen(e.pts) : 0); x += q.x; z += q.z; c++; } }
      if (c) { n.x = x / c; n.z = z / c; } return;
    }
    const c = meetAt(ni, (ei, end) => mouths[ei]![end]?.box ?? 0.5, 6, 9); if (c) { n.x = c.x; n.z = c.z; }
  });

  // --- final polylines: node, mouth, street, mouth, node
  nodes.forEach((n, ni) => { // off the ground, the widest road decides
    if (n.ground) return; let best = -1; for (const k of n.edges) if (best < 0 || edges[k]!.fwd > edges[best]!.fwd) best = k;
    const e = edges[best]!, i = e.b === ni ? e.pts.length - 2 : 0; n.x = e.pts[i]!; n.z = e.pts[i + 1]!;
  });
  edges.forEach((e, ei) => {
    const A = nodes[e.a]!, B = nodes[e.b]!;
    if (e.elevated) {
      e.foot = [0, 0];
      for (const end of [0, 1] as const) {
        const n = end ? B : A, q = end ? reverse(e.pts) : e.pts.slice(), d = Math.hypot(q[0]! - n.x, q[1]! - n.z);
        // a ramp that lands at the edge of a wide junction runs on to its middle at street level
        if (n.ground && d > 4) { q.unshift(n.x, n.z); e.foot[end] = d; } else { q[0] = n.x; q[1] = n.z; }
        e.pts = end ? reverse(q) : q;
      }
      return;
    }
    const L = lineLen(e.pts), [ma, mb] = mouths[ei]!;
    const s0 = ma ? ma.box : 0, s1 = L - (mb ? mb.box : 0);
    let mid = slice(e.pts, s0, s1);
    if (mid.length < 4) { const p = pointAt(e.pts, (s0 + s1) / 2); mid = [p.x, p.z]; }
    const pts: Line = [];
    // a street that simply leaves the map ends where its line ends; everything else runs into the node
    const freeA = A.rim && A.edges.length === 1, freeB = B.rim && B.edges.length === 1;
    if (freeA) { A.x = mid[0]!; A.z = mid[1]!; } else pts.push(A.x, A.z);
    if (freeB) { B.x = mid[mid.length - 2]!; B.z = mid[mid.length - 1]!; }
    pts.push(...mid);
    if (!freeB) pts.push(B.x, B.z);
    e.pts = reverse(unhook(reverse(unhook(dedupe(pts)))));
    const fix = (m: Mouth | null, end: 0 | 1) => { if (!m) return; const q = end ? reverse(e.pts) : e.pts, d = Math.hypot(q[2]! - q[0]!, q[3]! - q[1]!); m.walk = d + (m.walk - m.box); m.box = d; };
    fix(ma, 0); fix(mb, 1);
  });
  return { nodes, edges, kind, mouths, bare };
}

/** Drop vertices that make a little hook right next to the node. */
function unhook(p: Line): Line {
  const q = p.slice();
  while (q.length > 4) { const ax = q[2]! - q[0]!, az = q[3]! - q[1]!, bx = q[4]! - q[2]!, bz = q[5]! - q[3]!, a = Math.hypot(ax, az), b = Math.hypot(bx, bz); if (Math.min(a, b) < 3 && (ax * bx + az * bz) / (a * b || 1) < 0.5) q.splice(2, 2); else break; }
  return q;
}

function dedupe(p: Line): Line { const o: Line = [p[0]!, p[1]!]; for (let i = 2; i < p.length; i += 2) if (Math.hypot(p[i]! - o[o.length - 2]!, p[i + 1]! - o[o.length - 1]!) > 0.02 || i === p.length - 2 && o.length === 2) o.push(p[i]!, p[i + 1]!); return o; }

/**
 * Walk out of the junction until the kerbs have closed in; the crosswalk goes there. Where OpenStreetMap has the crossing
 * mapped near that spot, its position and slant win.
 */
function mouthOf(p: Line, w: number, len: number, plain: boolean, from: number, f: Field | null, crossings: Line[], grid: PointGrid<number>, fallback: () => number): Mouth {
  const lim = Math.min(46, len * 0.48);
  const at = (s: number, side: number, o: number): [number, number] => { const q = pointAt(p, s); return [q.x - q.dz * side * o, q.z + q.dx * side * o]; };
  /** [distance where the kerb has closed, was there an opening at all] */
  const side = (sd: number): [number, boolean] => {
    if (!f) return [NaN, false];
    for (let s = from; s < lim; s += 0.25) {
      let ok = true;
      for (let t = 0; t <= 3 && ok; t += 0.5) { const [x, z] = at(s + t, sd, w / 2 + 0.75); if (f.inside(x, z)) ok = false; }
      if (ok) return [s, s > from + 1];
    }
    return [NaN, false];
  };
  const [l, lo] = side(-1), [r, ro] = side(1);
  const loose = Number.isNaN(l) && Number.isNaN(r), guess = Math.min(Math.max(fallback(), from ? from + 2.5 : 0), lim * 0.9), lv = Number.isNaN(l) ? guess : l, rv = Number.isNaN(r) ? guess : r;
  let walk = plain ? 0 : loose ? guess : Math.abs(lv - rv) > 5 ? Math.max(lv, rv) - 1.5 : lo && ro ? (lv + rv) / 2 : lo || ro ? Math.max(lv, rv) : Math.max(lv, rv, guess);
  const window = Number.isNaN(l) || Number.isNaN(r) ? 12 : 7;
  if (!plain) walk = Math.max(3, walk, from ? Math.min(from + 1.5, lim) : 0);
  // A mapped crossing beats the guess: the first one outside the junction core, unless it is clearly further up the street.
  let ax = 0, az = 0, found = false;
  {
    const core = plain ? 0 : Math.max(3, (fallback() - 3) * 0.6, from), seen = new Set<number>(), road = slice(p, 0, lim), hits: { s: number; ax: number; az: number }[] = [];
    for (let s = 0; s <= lim; s += 6) { const c = pointAt(p, s); for (const h of grid.within(c.x, c.z, w / 2 + 12)) seen.add(h.v); }
    for (const v of [...seen].sort((a, b) => a - b)) {
      const q = crossings[v]!;
      for (let i = 2; i < q.length; i += 2) {
        const dx = q[i]! - q[i - 2]!, dz = q[i + 1]! - q[i - 1]!, m = Math.hypot(dx, dz); if (m < 0.5) continue;
        // extend each piece by 2 m: crossings are often mapped kerb to centre
        const hit = crossing(road, [q[i - 2]! - (dx / m) * 2, q[i - 1]! - (dz / m) * 2, q[i]! + (dx / m) * 2, q[i + 1]! + (dz / m) * 2]); if (!hit) continue;
        const pr = project(p, hit[0], hit[1]), t = pointAt(p, pr.s), sin = Math.abs((dx / m) * -t.dz + (dz / m) * t.dx), sg = dx * -t.dz + dz * t.dx > 0 ? 1 : -1;
        if (sin > 0.6 && (plain ? pr.s < 6 : pr.s > core && pr.s < walk + window)) hits.push({ s: pr.s, ax: (dx / m) * sg, az: (dz / m) * sg });
      }
    }
    hits.sort((a, b) => a.s - b.s);
    if (hits[0]) { found = true; walk = hits[0].s; ax = hits[0].ax; az = hits[0].az; }
  }
  const q = pointAt(p, Math.max(walk, 0.01)), away = pointAt(p, walk + 1);
  if (!found) { ax = -q.dz; az = q.dx; }
  // straighten tiny slants, keep the real ones
  const slant = ax * q.dx + az * q.dz; if (Math.abs(slant) < 0.07) { ax = -q.dz; az = q.dx; }
  const need = w / 2 / Math.max(0.6, Math.abs(ax * -q.dz + az * q.dx));
  const reach = (s: number): number => { const d = f ? f.ray(q.x, q.z, ax * s, az * s, need + 5) : Infinity; return d < need + 5 && d > need - 2 ? d : need; };
  const a = reach(-1), b = reach(1);
  return { box: Math.max(plain ? 2 : 1, walk - 2.2 - Math.min(0.8, Math.abs(slant)) * w * 0.4), walk, c: [q.x, q.z], L: [q.x - ax * a, q.z - az * a], R: [q.x + ax * b, q.z + az * b], dx: away.dx, dz: away.dz, loose, mapped: found };
}

/** Mapped pedestrian crossings of the carriageway. */
export function crossingLines(o: Osm): Line[] {
  const out: Line[] = [];
  for (const w of o.ways) if (/^(footway|path)$/.test(w.tags.highway ?? '') && (w.tags.footway === 'crossing' || w.tags.path === 'crossing' || (w.tags.crossing && w.tags.crossing !== 'no'))) { const l = wayLine(o, w); if (l.length >= 4) out.push(l); }
  return out;
}
