/**
 * Turns the road graph into drivable paths. Everything a vehicle can be on is an "element": a lane of a street, or a
 * connector through a junction (straight on, a right-turn arc, a left-turn arc…). Elements share one pool of evenly
 * spaced samples, so position, height and speed limit at an arc length are a multiply and a lerp.
 *
 * Built once at load; afterwards everything is read-only typed arrays.
 */
import type { RoadClass, RoadEdge, StreetsFile } from '../shared/city-types.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { alongValley, inValley } from '../shared/valley.ts';
import { followed, kink, paired } from './lowlanes.ts';
import { Mask, NumList, along, boundsOf, clamp, csr, hypot, polyLength, project, relax, resample, smooth, within, wrap } from './util.ts';
import { RouteIndex, type Route } from './tracks.ts';

export const LANE = 0, CONN = 1;
export const TURN = { Straight: 0, Left: 1, Right: 2 } as const;
/** Element flags. */
export const F = {
  Bike: 1, /** Streetcars only. */ Rail: 2, Elevated: 4, /** Leads nowhere: never routed into, never spawned on. */ Trap: 8,
  /** The world ends here; vehicles leave the simulation. */ Exit: 16, /** The world begins here. */ Entry: 32,
  /** Streetcar tracks run along this lane. */ Tram: 64, /** No right turn on red. */ NoRtor: 128,
} as const;
/** What governs the end of a lane. */
export const RULE = { Free: 0, Signal: 1, Stop: 2, AllWay: 3, Yield: 4 } as const;
/** How two connectors get in each other's way. */
export const CF = { Cross: 0, Merge: 1, Diverge: 2 } as const;

export const CLASS_ID: Record<RoadClass, number> = { pedestrian: 0, service: 1, residential: 2, tertiary: 3, secondary: 4, primary: 5, motorway: 6 };
const LIMIT = [0, 4.2, 8.3, 10, 11.1, 11.1, 25];

/** Lateral positions, metres to the right of the a→b centreline. Lane 0 is always the kerb lane of its direction. */
export interface Layout { fwd: number[]; back: number[]; /** NaN = none */ bikeF: number; bikeB: number; bikePainted: boolean; parkR: number; parkL: number; laneW: number }

const PARK_W = 2.3, BIKE_W = 1.7, /** lane of a ramp */ RAMP_W = 3.7;

/**
 * Same cross-section as the painted lines (tools/data/streets-paint.ts), kerb to kerb:
 * left kerb | bike | parking | lanes b→a | yellow | lanes a→b | parking | bike | right kerb.
 */
export function layoutOf(e: RoadEdge, bikeR: boolean, bikeL: boolean): Layout {
  const half = e.width / 2, n = Math.max(1, e.fwd + e.back);
  let hi = half, lo = -half;
  if (bikeR) hi -= BIKE_W; if (bikeL) lo += BIKE_W;
  const parkR = e.parking[0] ? hi - PARK_W / 2 : NaN, parkL = e.parking[1] ? lo + PARK_W / 2 : NaN;
  if (e.parking[0]) hi -= PARK_W; if (e.parking[1]) lo += PARK_W;
  if (e.cls === 'motorway' && !e.back && hi - lo > n * RAMP_W + 1) { lo += 0.6; hi = lo + n * RAMP_W; } // ramps are wider than their lanes: a narrow shoulder on the left, the rest on the right
  const w = (hi - lo) / n, off = Math.min(w / 2, 2.1), fwd: number[] = [], back: number[] = [];
  // in over-wide lanes people drive nearer the centreline than the kerb
  for (let i = e.fwd - 1; i >= 0; i--) fwd.push(lo + (e.back + i) * w + off);
  for (let i = 0; i < e.back; i++) back.push(lo + (i + 1) * w - off);
  return {
    fwd, back, laneW: w, parkR, parkL, bikePainted: bikeR || bikeL,
    // on a one-way street a strip on the left also runs with the traffic
    bikeF: e.fwd > 0 ? (bikeR ? half - BIKE_W / 2 : bikeL && !e.back ? -half + BIKE_W / 2 : hi - 0.45) : NaN,
    bikeB: e.back > 0 ? (bikeL ? -half + BIKE_W / 2 : bikeR && !e.fwd ? half - BIKE_W / 2 : lo + 0.45) : NaN,
  };
}

/** The file only says "has cycle lanes"; which side comes from the painted edge lines. */
function bikeSides(s: StreetsFile): [boolean, boolean][] {
  const lines = s.markings.filter((m) => m.t === 0 && m.w === 0.15 && !m.dash && m.p.length >= 4).map((m) => ({ p: m.p, b: boundsOf(m.p) }));
  return s.edges.map((e) => {
    if (!e.bike) return [false, false];
    const L = polyLength(e.pts), at = [0.2, 0.35, 0.5, 0.65, 0.8].map((f) => along(e.pts, L * f)); // (crossings and stops interrupt the paint)
    const has = (o: number) => at.filter((q) => { const x = q[0] - q[3] * o, z = q[1] + q[2] * o; return lines.some(({ p, b }) => x > b[0] - 0.3 && x < b[2] + 0.3 && z > b[1] - 0.3 && z < b[3] + 0.3 && within(p, x, z, 0.3)); }).length > 1;
    const r = has(e.width / 2 - BIKE_W), l = has(-e.width / 2 + BIKE_W);
    return r || l ? [r, l] : [true, e.back > 0 && e.width - (e.fwd + e.back) * 3 > BIKE_W * 2 - 0.5];
  });
}

interface Elem {
  kind: number; flag: number; edge: number; dir: number; idx: number; cnt: number; node: number; from: number; to: number; turn: number; leg: number;
  pts: number[]; y: number[] | null; limit: number; rule: number; prio: number;
  /** Lanes: metres cut off at the start, and the length before cutting. */ lead: number; full: number;
  /** Lanes: metres clearEnds() took from the start and the end, and the line as it was before. */ cutA: number; cutB: number; whole: number[] | null;
}
/** One end of a street as seen from the junction it runs into. */
export interface Leg { edge: number; end: 0 | 1; node: number; trim: number; /** Pointing away from the junction. */ dx: number; dz: number; half: number; cls: number; in: number[]; out: number[]; bikeIn: number; bikeOut: number }

export interface CrossRec { walk: number; node: number; edge: number; ax: number; az: number; dx: number; dz: number; len: number; half: number; /** Arc lengths where the asphalt starts and ends. */ k0: number; k1: number; signal: boolean }

export class Net {
  readonly n: number; readonly nLanes: number;
  readonly kind: Uint8Array; readonly flag: Uint8Array; readonly turn: Uint8Array; readonly rule: Uint8Array;
  /** Right of way at junctions without lights: higher goes first. */ readonly prio: Uint8Array;
  readonly edge: Int32Array; readonly dir: Uint8Array; readonly idx: Uint8Array; readonly cnt: Uint8Array;
  /** Junction a lane ends at / a connector belongs to (-1 outside). */ readonly node: Int32Array;
  readonly from: Int32Array; readonly to: Int32Array;
  /** Street end (edge * 2 + end) whose signal applies to the element. */ readonly leg: Int32Array;
  readonly len: Float32Array; readonly limit: Float32Array; ds: Float32Array;
  p0: Int32Array; readonly pn: Int32Array;
  readonly X: Float32Array; readonly Y: Float32Array; readonly Z: Float32Array; /** Speed limit including bends ahead. */ readonly V: Float32Array; readonly laneW: Float32Array;
  readonly left: Int32Array; readonly right: Int32Array;
  /** Innermost lane of the oncoming direction, for innermost lanes of undivided streets. */ readonly opp: Int32Array;
  /** Start and scale of a lane along its street, so that places on neighbouring lanes can be compared. */ readonly lead: Float32Array; readonly full: Float32Array;
  /** Kerb lane ↔ cycle path of the same direction (-1 = none), and how far the path lies to the right of the lane centre. */ readonly beside: Int32Array; readonly besideGap: Float32Array;
  /** Lane → connectors leaving it, and connectors arriving in it. */ readonly outS: Int32Array; readonly outL: Int32Array; readonly inS: Int32Array; readonly inL: Int32Array;
  /** Conflicts per connector: other connector, my range, their range, kind. */
  readonly cfS: Int32Array; readonly cfO: Int32Array; readonly cfK: Uint8Array;
  readonly cfA0: Float32Array; readonly cfA1: Float32Array; readonly cfB0: Float32Array; readonly cfB1: Float32Array;
  /** Where a left-turner waits for a gap (front bumper arc length), or -1. */ readonly waitS: Float32Array;
  /** Crosswalks per element: crossing, arc range, position along the crossing. */
  readonly xhS: Int32Array; readonly xhC: Int32Array; readonly xh0: Float32Array; readonly xh1: Float32Array; readonly xhU: Float32Array;
  readonly crossings: CrossRec[];
  readonly legs: (Leg | null)[];
  /** Road node → merged junction, and members. */ readonly junction: Int32Array; readonly members: number[][];
  readonly layouts: Layout[];
  readonly lanesOf: Int32Array[];
  /** Bounding circle per element. */ cx: Float32Array; cz: Float32Array; cr: Float32Array;

  /** Streetcar lines as chains of elements; `at` = metres along the route at the start of each, plus the end of the last. `again`: a line that goes round is at piece [0] where it was at piece [1] before. */ readonly lines: { el: Int32Array; at: Float64Array; again?: readonly [number, number] }[] = [];

  /** Whatever follows from the rest: lanes that the build has laid out come without it (ways.ts). */
  again(): void {
    const n = this.n; for (let i = 0; i < n; i++) if (!this.full[i]) this.full[i] = this.len[i]!; this.ds = new Float32Array(n); this.p0 = new Int32Array(n); this.cx = new Float32Array(n); this.cz = new Float32Array(n); this.cr = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++) { const m = this.pn[i]!; this.p0[i] = p; this.ds[i] = this.len[i]! / (m - 1); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const e = p + m; p < e; p++) { const x = this.X[p]!, z = this.Z[p]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } this.cx[i] = (x0 + x1) / 2; this.cz[i] = (z0 + z1) / 2; this.cr[i] = hypot(x1 - x0, z1 - z0) / 2; }
  }

  constructor(readonly streets: StreetsFile, readonly road: Mask, routes: readonly Route[] = []) {
    const { edges, nodes } = streets, E = edges.length;
    const drivable = (e: RoadEdge) => e.cls !== 'pedestrian' && e.fwd + e.back > 0 && e.pts.length >= 4 && e.a !== e.b && polyLength(e.pts) > 0.3;
    const L = edges.map((e) => polyLength(e.pts));
    const sides = bikeSides(streets);
    this.layouts = edges.map((e, i) => layoutOf(e, sides[i]![0], sides[i]![1]));
    const bars = stopBars(streets), boxes = edges.map((e) => boundsOf(e.pts));
    /** Kerb lanes with a cycle track that lead round a streetcar platform (College Street at Spadina Avenue), as from>to: nobody rides between the platform and the tracks. */ const round = new Set(edges.filter((e) => e.bike && e.fwd && !e.back).map((e) => `${e.a}>${e.b}`));
    const high = edges.map((e) => !!e.elev && e.elev.some((v) => Math.abs(v) > (alongValley(e.pts) ? 0.03 : 0.3))); // up in the air, or down in the cut below a street
    const up: [boolean, boolean][] = edges.map((e) => [!!e.elev && Math.abs(e.elev[0]!) > 0.6, !!e.elev && Math.abs(e.elev[e.elev.length - 1]!) > 0.6]); // ramps come down to earth at one end

    // --- crossings, located on the streets they really cross
    this.crossings = [];
    const hitOnEdge = new Map<number, Zebra[]>();
    streets.walkEdges.forEach((w, wi) => {
      const A = streets.walkNodes[w.a]!, B = streets.walkNodes[w.b]!, len = hypot(B.x - A.x, B.z - A.z), drive = w.kind !== 1;
      if (len < 0.5) return;
      const dx = (B.x - A.x) / len, dz = (B.z - A.z) / len;
      let k0 = Infinity, k1 = -Infinity;
      for (let s = 0; s <= len; s += 0.25) if (road.at(A.x + dx * s, A.z + dz * s)) { k0 = Math.min(k0, s); k1 = Math.max(k1, s); }
      if (drive && k1 - k0 < 1.5) return; // plain sidewalk; the rest are sidewalks that run on across a driveway or lane
      const nd = w.node ?? -1;
      let cross = -1, best = Infinity;
      const bx0 = Math.min(A.x, B.x), bx1 = Math.max(A.x, B.x), bz0 = Math.min(A.z, B.z), bz1 = Math.max(A.z, B.z);
      edges.forEach((e, ei) => {
        const b = boxes[ei]!; if (b[0] > bx1 || b[2] < bx0 || b[1] > bz1 || b[3] < bz0 || !drivable(e)) return;
        const h = segHit(e.pts, A.x, A.z, B.x, B.z);
        if (!h || (high[ei] && Math.abs(sampleY(e.elev!, h.s / L[ei]!)) > 1.5)) return;
        if (!drive) { const list = hitOnEdge.get(ei) ?? []; list.push({ s: h.s, half: w.width / 2, node: nd }); hitOnEdge.set(ei, list); }
        const d = Math.abs(h.u - len / 2) + (ei === w.edge ? -100 : 0);
        if (d < best) { best = d; cross = ei; }
      });
      if (drive && cross < 0) return;
      const ed = w.edge ?? cross;
      if (!(k1 > k0)) { const hw = ed >= 0 ? Math.min(edges[ed]!.width / 2, len / 2 - 0.2) : len / 2; k0 = len / 2 - hw; k1 = len / 2 + hw; }
      this.crossings.push({ walk: wi, node: nd, edge: ed, ax: A.x, az: A.z, dx, dz, len, half: drive ? Math.min(1.4, w.width / 2) : w.width / 2, k0: Math.max(0, k0 - 0.12), k1: Math.min(len, k1 + 0.12), signal: nd >= 0 && !!nodes[nd]?.signal });
    });

    // --- which nodes are really one junction? trims decide, trims depend on the junction: iterate
    const uf = nodes.map((_, i) => i);
    const find = (a: number): number => { while (uf[a] !== a) a = uf[a] = uf[uf[a]!]!; return a; };
    let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
    nodes.forEach((n, i) => { if (n.edges.some((e) => high[e])) return; bx0 = Math.min(bx0, n.x); bx1 = Math.max(bx1, n.x); bz0 = Math.min(bz0, n.z); bz1 = Math.max(bz1, n.z); void i; });
    bx0 = Math.max(bx0, WORLD.minX); bx1 = Math.min(bx1, WORLD.maxX); bz0 = Math.max(bz0, WORLD.minZ); bz1 = Math.min(bz1, WORLD.maxZ);
    const rim = nodes.map((n) => n.edges.filter((e) => drivable(edges[e]!)).length <= 1 && (n.x < bx0 + 8 || n.x > bx1 - 8 || n.z < bz0 + 8 || n.z > bz1 - 8));
    let trims: [number, number][] = [], els: Elem[] = [], nLanes = 0, chains: Step[][] = [];
    const rails = new RouteIndex(routes), cuts = raisedCrossings(edges, high, L);
    for (let attempt = 0; ; attempt++) {
    for (let pass = 0; pass < 4; pass++) {
      const legsAt = nodes.map(() => [] as { e: number; end: 0 | 1 }[]);
      edges.forEach((e, i) => { if (!drivable(e) || find(e.a) === find(e.b)) return; legsAt[find(e.a)]!.push({ e: i, end: 0 }); legsAt[find(e.b)]!.push({ e: i, end: 1 }); });
      trims = edges.map((e, i) => (drivable(e) && find(e.a) !== find(e.b) ? [this.trim(i, 0, legsAt[find(e.a)]!, up, L, hitOnEdge, bars), this.trim(i, 1, legsAt[find(e.b)]!, up, L, hitOnEdge, bars)] : [0, 0]));
      for (const c of cuts) { const t = trims[c.major]!; t[c.end] = Math.max(t[c.end], c.reach); } // the junction in front of a crossing takes it in
      let merged = false;
      edges.forEach((e, i) => {
        if (!drivable(e) || high[i] || rim[e.a] || rim[e.b] || find(e.a) === find(e.b)) return;
        const both = legsAt[find(e.a)]!.length > 2 && legsAt[find(e.b)]!.length > 2;
        if (L[i]! < 7 || (both && L[i]! < 40 && L[i]! - trims[i]![0] - trims[i]![1] < 5.5)) { uf[find(e.b)] = find(e.a); merged = true; }
      });
      if (!merged) break;
    }
    this.junction = Int32Array.from(nodes.map((_, i) => find(i)));
    this.members = nodes.map(() => []);
    nodes.forEach((_, i) => this.members[find(i)]!.push(i));

    // --- lanes
    els = [];
    this.legs = new Array<Leg | null>(E * 2).fill(null);
    this.lanesOf = edges.map(() => new Int32Array(0));
    edges.forEach((e, ei) => {
      if (!drivable(e) || find(e.a) === find(e.b)) return;
      let [ta, tb] = trims[ei]!;
      const keep = Math.min(L[ei]! * 0.5, 1.5);
      if (ta + tb > L[ei]! - keep) { const k = (L[ei]! - keep) / (ta + tb); ta *= k; tb *= k; }
      const lay = this.layouts[ei]!, cls = CLASS_ID[e.cls];
      const cut = cutLine(e.pts, ta, L[ei]! - tb), mid = relax(resample(cut, 1.5), high[ei] ? 12 : 5);
      const yAt = high[ei] ? heights(e, mid) : null;
      const flag0 = (high[ei] ? F.Elevated : 0), made: number[] = [], tight = e.fwd && e.back ? null : this.squeeze(ei, mid, boxes, drivable);
      const mk = (dir: number, off: number, idx: number, cnt: number, bike: boolean) => {
        const node = find(dir ? e.a : e.b), p = tight ? inStrip(mid, tight, e.fwd + e.back, bike ? -1 : idx, lay.bikePainted ? lay.bikeF : NaN) : parallel(mid, off), y = yAt ? yAt.slice() : null;
        if (dir) { flipLine(p); y?.reverse(); }
        const start = dir ? e.b : e.a, end = dir ? e.a : e.b;
        els.push({
          kind: LANE, flag: flag0 | (bike ? F.Bike : 0) | (rim[end] ? F.Exit : 0) | (rim[start] ? F.Entry : 0) | (e.tram && !bike && idx === cnt - 1 ? F.Tram : 0),
          edge: ei, dir, idx, cnt, node, from: -1, to: -1, turn: 0, leg: ei * 2 + (dir ? 0 : 1), pts: p, y, limit: high[ei] && e.cls === 'motorway' && (e.fwd + e.back === 1 || slope(yAt!, mid) > 0.02) ? 15 : LIMIT[cls]!, rule: RULE.Free, prio: 0, lead: 0, full: polyLength(p), cutA: 0, cutB: 0, whole: null,
        });
        made.push(els.length - 1);
        return els.length - 1;
      };
      const side = (end: 0 | 1): Leg => {
        const p = end ? flipLine(mid.slice()) : mid, a = along(p, 0), b = along(p, Math.min(8, polyLength(p) * 0.7)), dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz) || 1;
        return { edge: ei, end, node: find(end ? e.b : e.a), trim: end ? tb : ta, dx: dx / l, dz: dz / l, half: e.width / 2, cls, in: [], out: [], bikeIn: -1, bikeOut: -1 };
      };
      const la = (this.legs[ei * 2] = side(0)), lb = (this.legs[ei * 2 + 1] = side(1));
      lay.fwd.forEach((o, i) => { const k = mk(0, o, i, lay.fwd.length, false); la.out.push(k); lb.in.push(k); });
      lay.back.forEach((o, i) => { const k = mk(1, o, i, lay.back.length, false); lb.out.push(k); la.in.push(k); });
      if (e.tram && !high[ei]) { this.ontoTrack(lb.in.map((k) => els[k]!), rails); this.ontoTrack(la.in.map((k) => els[k]!), rails); }
      if (!high[ei] && cls >= CLASS_ID.residential && cls < CLASS_ID.motorway) {
        const platF = e.tram && round.has(`${e.a}>${e.b}`), platB = e.tram && round.has(`${e.b}>${e.a}`); // the tracks run beside the middle of such a street: the cycle track opposite moves with the lanes
        if (!Number.isNaN(lay.bikeF) && !platF) { const k = mk(0, lay.bikeF, 0, 1, true); la.bikeOut = k; lb.bikeIn = k; if (platB) this.makeRoom(els[k]!, els[lb.in[0]!]!, 2.4, 0.6); }
        if (!Number.isNaN(lay.bikeB) && !platB) { const k = mk(1, lay.bikeB, 0, 1, true); lb.bikeOut = k; la.bikeIn = k; if (platF) this.makeRoom(els[k]!, els[la.in[0]!]!, 2.4, 0.6); }
      }
      const c = cuts.find((q) => q.minor === ei);
      if (c) { // the road that gives way: a lane up to the crossing, a gap, a second lane behind it
        const one = els[made[0]!]!, whole = one.pts, y = one.y!, n = polyLength(whole), at = (t: number) => { const p = along(e.pts, t); return project(whole, p[0], p[1])[1]; }, a = at(c.s0), b = at(c.s1), part = (u: number, w: number) => y.map((_, k) => sampleY(y, (u + ((w - u) * k) / (y.length - 1)) / n));
        const two: Elem = { ...one, pts: cutLine(whole, b, n), y: part(b, n), lead: b, flag: one.flag & ~F.Entry }; c.from = made[0]!; c.to = els.length; c.path = cutLine(whole, a, b); c.y = part(a, b);
        one.pts = cutLine(whole, 0, a); one.y = part(0, a); one.flag &= ~F.Exit; one.node = find(c.end ? edges[c.major]!.b : edges[c.major]!.a); one.rule = RULE.Yield; els.push(two); made.push(c.to); lb.in = [c.to];
      }
      this.lanesOf[ei] = Int32Array.from(made);
    });
    nLanes = els.length;

    // --- connectors
    const legsOf = nodes.map(() => [] as Leg[]);
    for (const l of this.legs) if (l) legsOf[l.node]!.push(l);
    this.dropDoubles(els);
    const made = nodes.map(() => [] as Elem[]), link = (ni: number) => { const vale = inValley(nodes[ni]!.x, nodes[ni]!.z); made[ni] = []; this.connect(els, made[ni]!, ni, legsOf[ni]!, this.members[ni]!.some((m) => nodes[m]!.signal)); if (vale && legsOf[ni]!.some((l) => edges[l.edge]!.elev)) { const only = paired(legsOf[ni]!.map((l) => ({ e: edges[l.edge]!, dx: l.dx, dz: l.dz, in: l.in, out: l.out }))); if (only) made[ni] = this.straightOn(els, made[ni]!, only); } if (vale) for (const c of made[ni]!) { const a = edges[els[c.from]!.edge], b = edges[els[c.to]!.edge]; if (!a || !b || a === b || !(a.elev || b.elev)) continue; const p = followed(a, b, c.pts); if (p) c.pts = p; } };
    nodes.forEach((_, ni) => {
      if (!legsOf[ni]!.length) return;
      link(ni);
      for (let round = 0; round < 3 && this.clearEnds(els, legsOf[ni]!, made[ni]!); round++) link(ni);
    });
    // streets that shrank to a stub between two junctions belong to one big junction
    let stubs = 0;
    if (attempt < 2) edges.forEach((e, i) => {
      const a = find(e.a), b = find(e.b); if (a === b || L[i]! > 45 || !this.lanesOf[i]!.length || up[i]![0] || up[i]![1] || legsOf[a]!.length < 3 || legsOf[b]!.length < 3) return;
      if (this.lanesOf[i]!.some((l) => !(els[l]!.flag & (F.Bike | F.Trap)) && polyLength(els[l]!.pts) < 10.5)) { uf[b] = a; stubs++; }
    });
    if (stubs) continue;
    for (const c of cuts) { const a = els[c.from]!; made[a.node]!.push({ ...a, kind: CONN, edge: -1, from: c.from, to: c.to, pts: c.path, y: c.y, prio: 12, lead: 0, full: 0 }); } // everything on the wider road goes first
    const conns = made.flat(), own = this.layRails(els, conns, routes);
    nLanes = els.length; chains = own.chains;
    for (const c of conns) els.push(c);
    for (const c of own.conns) els.push(c);
    break;
    }
    const ids = new Map(els.map((e, i) => [e, i]));
    for (const c of chains) this.lines.push({ el: Int32Array.from(c.map((q) => ids.get(q.el)!)), at: Float64Array.from([...c.map((q) => q.a), c.length ? c[c.length - 1]!.b : 0]) });
    // (the whole streetcar has to be on the line already where it starts anew)
    this.lines.forEach((l, i) => { const ring = routes[i]!.ring ?? 0; if (!ring) return; for (let b = 0; b < l.el.length; b++) if (l.at[b]! > 45 && els[l.el[b]!]!.kind === LANE) for (let a = l.el.length - 1; a > b; a--) if (l.el[a] === l.el[b] && Math.abs(l.at[a]! - l.at[b]! - ring) < 1.5) { l.again = [a, b]; return; } });
    this.nLanes = nLanes;

    // --- freeze
    const N = (this.n = els.length);
    const X = new NumList(), Y = new NumList(), Z = new NumList(), V = new NumList();
    this.kind = new Uint8Array(N); this.flag = new Uint8Array(N); this.turn = new Uint8Array(N); this.rule = new Uint8Array(N); this.prio = new Uint8Array(N);
    this.edge = new Int32Array(N); this.dir = new Uint8Array(N); this.idx = new Uint8Array(N); this.cnt = new Uint8Array(N); this.node = new Int32Array(N);
    this.from = new Int32Array(N); this.to = new Int32Array(N); this.leg = new Int32Array(N); this.len = new Float32Array(N); this.limit = new Float32Array(N); this.ds = new Float32Array(N);
    this.p0 = new Int32Array(N); this.pn = new Int32Array(N); this.left = new Int32Array(N).fill(-1); this.right = new Int32Array(N).fill(-1); this.waitS = new Float32Array(N).fill(-1);
    this.cx = new Float32Array(N); this.cz = new Float32Array(N); this.cr = new Float32Array(N);
    this.lead = Float32Array.from(els.map((e) => e.lead)); this.full = Float32Array.from(els.map((e) => e.full));
    const outR: number[][] = els.map(() => []), inR: number[][] = els.map(() => []);
    els.forEach((el, i) => {
      const step = el.kind === CONN ? 0.5 : 1.5, y0 = el.y, p = resample(el.pts, step), m = p.length / 2, len = polyLength(p);
      this.kind[i] = el.kind; this.flag[i] = el.flag; this.turn[i] = el.turn; this.rule[i] = el.rule; this.prio[i] = el.prio; this.edge[i] = el.edge; this.dir[i] = el.dir; this.idx[i] = el.idx; this.cnt[i] = el.cnt;
      this.node[i] = el.node; this.from[i] = el.from; this.to[i] = el.to; this.leg[i] = el.leg; this.len[i] = len; this.limit[i] = el.limit; this.ds[i] = len / (m - 1); this.p0[i] = X.length; this.pn[i] = m;
      const v = bendLimits(p, el.limit, el.flag & F.Bike ? 1.5 : 2.4, el.flag & F.Bike ? 1.1 : 2);
      // a connection lies on the road it comes from up to its end, then on the one it goes to; at both ends it meets its lanes
      const vale = inValley(p[0]!, p[1]!), lift = y0 && el.kind === CONN ? [el.from, el.to].map((q) => edges[els[q]!.edge]).filter((e) => !!e).map((e) => ({ e, L: polyLength(e.pts) })) : [];
      const bed = (x: number, z: number, y: number): number => { let end = vale && lift.some((q) => !q.e.elev) ? 0 : y; const y1 = end; if (vale) { let best = Infinity, by = end; for (const low of [true, false]) for (const { e, L } of lift) { if (!e.elev === low) continue; const c = project(e.pts, x, z), over = Math.max(0, c[0] - e.width / 2) + (c[1] > 0.01 && c[1] < L - 0.01 ? 0 : 0.5 + c[0]); if (over < best) { best = over; by = low ? heights(e, [x, z])[0]! : 0; } } return by; } for (const { e, L } of lift) { const c = project(e.pts, x, z); if (c[0] > e.width / 2 + 1) continue; const h = e.elev ? heights(e, [x, z])[0]! : 0; if (c[1] > 0.01 && c[1] < L - 0.01) return h; if (end === y1) end = h; } return end; }; // (in the wedge between two pieces that meet at an angle: where they end)
      const ends = vale && lift.length === 2 ? lift.map(({ e }, k) => (e.elev ? heights(e, [p[k ? m * 2 - 2 : 0]!, p[k ? m * 2 - 1 : 1]!])[0]! : 0)) : y0 ? [y0[0]!, y0[y0.length - 1]!] : []; // (in the valley a lane may end well before its road does)
      const off = lift.length ? [ends[0]! - bed(p[0]!, p[1]!, y0![0]!), ends[1]! - bed(p[m * 2 - 2]!, p[m * 2 - 1]!, y0![y0!.length - 1]!)] : [];
      // a lane is as high as its street right beside it: its own heights slipped when an end of it was cut off to make room
      const up = y0 && el.kind === LANE ? heights(edges[el.edge]!, p) : null;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < m; k++) {
        const x = p[k * 2]!, z = p[k * 2 + 1]!;
        X.push(x); Z.push(z); V.push(v[k]!); const y = up ? up[k]! : y0 ? sampleY(y0, k / (m - 1)) : 0; Y.push(lift.length ? bed(x, z, y) + off[0]! + ((off[1]! - off[0]!) * k) / (m - 1) : y);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      }
      this.cx[i] = (x0 + x1) / 2; this.cz[i] = (z0 + z1) / 2; this.cr[i] = hypot(x1 - x0, z1 - z0) / 2;
      if (el.kind === CONN) { outR[el.from]!.push(i); inR[el.to]!.push(i); this.full[i] = len; }
    });
    this.X = X.f32(); this.Y = Y.f32(); this.Z = Z.f32(); this.V = V.f32();
    let c = csr(outR); this.outS = c.start; this.outL = c.list;
    c = csr(inR); this.inS = c.start; this.inL = c.list;
    for (let i = 0; i < nLanes; i++) if (!(this.flag[i]! & (F.Bike | F.Rail))) for (const j of this.lanesOf[this.edge[i]!]!) if (this.dir[j] === this.dir[i] && !(this.flag[j]! & F.Bike)) {
      if (this.idx[j] === this.idx[i]! + 1) this.left[i] = j; else if (this.idx[j] === this.idx[i]! - 1) this.right[i] = j;
    }

    this.opp = new Int32Array(N).fill(-1);
    for (let i = 0; i < nLanes; i++) if (!(this.flag[i]! & (F.Bike | F.Rail)) && this.idx[i] === this.cnt[i]! - 1) for (const j of this.lanesOf[this.edge[i]!]!) if (this.dir[j] !== this.dir[i] && !(this.flag[j]! & F.Bike) && this.idx[j] === this.cnt[j]! - 1) this.opp[i] = j;
    this.laneW = new Float32Array(N); for (let i = 0; i < nLanes; i++) this.laneW[i] = this.layouts[this.edge[i]!]!.laneW;
    this.beside = new Int32Array(N).fill(-1); this.besideGap = new Float32Array(N);
    for (let i = 0; i < nLanes; i++) if (this.flag[i]! & F.Bike) for (const j of this.lanesOf[this.edge[i]!]!) if (this.dir[j] === this.dir[i] && !(this.flag[j]! & F.Bike) && this.idx[j] === 0) {
      const k = this.p0[i]! + (this.pn[i]! >> 1), q = this.p0[j]! + (this.pn[j]! >> 1), h = this.heading(j, this.len[j]! / 2);
      const gap = -(this.X[k]! - this.X[q]!) * h[1] + (this.Z[k]! - this.Z[q]!) * h[0];
      if (gap > 0) { this.beside[i] = j; this.beside[j] = i; this.besideGap[i] = this.besideGap[j] = gap; }
    }
    // the same pairs straight across a junction
    for (let i = nLanes; i < N; i++) if (this.flag[i]! & F.Bike && this.turn[i] === TURN.Straight) {
      const a = this.beside[this.from[i]!]!, b = this.beside[this.to[i]!]!; if (a < 0 || b < 0) continue;
      for (let k = this.outS[a]!; k < this.outS[a + 1]!; k++) if (this.to[this.outL[k]!] === b) { const j = this.outL[k]!; this.beside[i] = j; this.beside[j] = i; this.laneW[j] = this.laneW[a]!;
        // the tightest spot on the way across counts
        let g = Math.min(this.besideGap[a]!, this.besideGap[b]!); for (let q = 0; q < this.pn[i]!; q += 3) { const x = this.X[this.p0[i]! + q]!, z = this.Z[this.p0[i]! + q]!; for (let w = 0; w < this.pn[j]!; w += 2) g = Math.min(g, hypot(this.X[this.p0[j]! + w]! - x, this.Z[this.p0[j]! + w]! - z)); }
        this.besideGap[i] = this.besideGap[j] = g;
        if (g < 1.12) { this.beside[i] = -1; this.beside[j] = -1; } }
    }

    // --- conflicts between connectors of the same junction
    const byNode = nodes.map(() => [] as number[]);
    for (let i = nLanes; i < N; i++) if (!(this.flag[i]! & F.Rail)) byNode[this.node[i]!]!.push(i);
    const cf: { o: number; k: number; a0: number; a1: number; b0: number; b1: number }[][] = els.map(() => []);
    for (const list of byNode) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) this.conflict(list[a]!, list[b]!, cf);
    // the rails may cross several junctions in one go
    for (let i = nLanes; i < N; i++) if (this.flag[i]! & F.Rail) for (let j = nLanes; j < N; j++) if (j !== i && (j < i || !(this.flag[j]! & F.Rail))) this.conflict(i, j, cf);
    const cS = csr(cf.map((r) => r.map((q) => q.o))); this.cfS = cS.start; this.cfO = cS.list;
    const flat = cf.flatMap((r) => r.sort((p, q) => p.a0 - q.a0));
    for (let i = 0; i < flat.length; i++) this.cfO[i] = flat[i]!.o;
    this.cfK = Uint8Array.from(flat.map((q) => q.k)); this.cfA0 = Float32Array.from(flat.map((q) => q.a0)); this.cfA1 = Float32Array.from(flat.map((q) => q.a1));
    this.cfB0 = Float32Array.from(flat.map((q) => q.b0)); this.cfB1 = Float32Array.from(flat.map((q) => q.b1));
    for (let i = nLanes; i < N; i++) if (this.turn[i] === TURN.Left && !(this.flag[i]! & F.Bike)) {
      // pull into the box up to the first path of the oncoming stream
      let w = Infinity;
      const h = this.heading(i, 0);
      for (let k = this.cfS[i]!; k < this.cfS[i + 1]!; k++) {
        const o = this.cfO[k]!, g = this.heading(o, 0);
        if (this.cfK[k] !== CF.Diverge && h[0] * g[0] + h[1] * g[1] < -0.6 && this.turn[o] !== TURN.Left) w = Math.min(w, this.cfA0[k]!);
      }
      if (w < Infinity && w - 0.5 > 3) this.waitS[i] = w - 0.5;
    }

    // --- lanes that lead nowhere
    const trap = new Uint8Array(N);
    for (let again = true; again;) {
      again = false;
      for (let i = 0; i < nLanes; i++) if (!trap[i] && !(this.flag[i]! & F.Exit)) {
        let ok = false;
        for (let k = this.outS[i]!; k < this.outS[i + 1]! && !ok; k++) ok = !trap[this.to[this.outL[k]!]!];
        if (!ok && !this.escapes(i, trap)) { trap[i] = 1; again = true; }
      }
    }
    for (let i = 0; i < N; i++) if (trap[this.kind[i] === CONN ? this.to[i]! : i]) this.flag[i] = this.flag[i]! | F.Trap;

    // --- crosswalks on elements
    const hits: { c: number; s0: number; s1: number; u: number }[][] = els.map(() => []);
    this.crossings.forEach((q, qi) => {
      const mx = q.ax + q.dx * q.len / 2, mz = q.az + q.dz * q.len / 2;
      for (let i = 0; i < N; i++) {
        const ux = this.cx[i]! - mx, uz = this.cz[i]! - mz, r = this.cr[i]! + q.len / 2 + 1;
        if (ux * ux + uz * uz > r * r) continue;
        const o = this.p0[i]!, m = this.pn[i]!;
        for (let k = 0; k < m - 1; k++) {
          const ax = this.X[o + k]!, az = this.Z[o + k]!, ex = this.X[o + k + 1]! - ax, ez = this.Z[o + k + 1]! - az;
          const den = ex * q.dz - ez * q.dx; if (Math.abs(den) < 1e-6) continue;
          const t = ((q.ax - ax) * q.dz - (q.az - az) * q.dx) / den, u = ((q.ax - ax) * ez - (q.az - az) * ex) / den;
          if (t < 0 || t >= 1 || u < -0.5 || u > q.len + 0.5 || this.Y[o + k]! > 1.5) continue;
          const sin = Math.abs(den) / (hypot(ex, ez) || 1), s = (k + t) * this.ds[i]!, w = q.half / Math.max(0.35, sin) + 0.25;
          hits[i]!.push({ c: qi, s0: s - w, s1: s + w, u }); break;
        }
      }
    });
    const hS = csr(hits.map((r) => r.map((h) => h.c))); this.xhS = hS.start;
    const hf = hits.flatMap((r) => r.sort((a, b) => a.s0 - b.s0));
    this.xhC = Int32Array.from(hf.map((h) => h.c)); this.xh0 = Float32Array.from(hf.map((h) => h.s0)); this.xh1 = Float32Array.from(hf.map((h) => h.s1)); this.xhU = Float32Array.from(hf.map((h) => h.u));
  }

  /** Position on lane j level with position s on lane i of the same street and direction. */
  across(i: number, j: number, s: number): number { return ((s + this.lead[i]!) * this.full[j]!) / Math.max(1, this.full[i]!) - this.lead[j]!; }

  /** Can the lane be left by changing lanes sideways? */
  private escapes(i: number, trap: Uint8Array): boolean {
    const j = this.left[i]!, k = this.right[i]!;
    const good = (q: number) => { if (q < 0 || trap[q]) return false; for (let o = this.outS[q]!; o < this.outS[q + 1]!; o++) if (!trap[this.to[this.outL[o]!]!]) return true; return false; };
    return good(j) || good(k);
  }

  /** Unit tangent of an element at arc length s. */
  heading(i: number, s: number): [number, number] {
    const o = this.p0[i]!, k = Math.min(this.pn[i]! - 2, Math.max(0, Math.floor(s / this.ds[i]!))), dx = this.X[o + k + 1]! - this.X[o + k]!, dz = this.Z[o + k + 1]! - this.Z[o + k]!, l = hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }

  /** How far from the node a street's lanes stop: behind the crosswalk, or where the crossing carriageway ends. */
  private trim(ei: number, end: 0 | 1, at: { e: number; end: 0 | 1 }[], up: [boolean, boolean][], L: number[], hits: Map<number, Zebra[]>, bars: Bar[]): number {
    const e = this.streets.edges[ei]!, len = L[ei]!, half = e.width / 2, dirs = (q: { e: number; end: 0 | 1 }): [number, number] => {
      const p = this.streets.edges[q.e]!.pts, l = L[q.e]!, m = mouth(p, q.end), a = along(p, q.end ? l - Math.min(m, l * 0.4) : Math.min(m, l * 0.4)), b = along(p, q.end ? l - Math.min(m + 10, l * 0.8) : Math.min(m + 10, l * 0.8)), d = hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    };
    if (at.length <= 1) return 0;
    const [ux, uz] = dirs({ e: ei, end });
    // where the expressway or a ramp gains or loses a lane, the lanes close up over a good way
    const taper = at.length === 2 && at.every((q) => this.streets.edges[q.e]!.cls === 'motorway') && this.streets.edges[at[0]!.e]!.fwd !== this.streets.edges[at[1]!.e]!.fwd; if (taper) return Math.min(up[ei]![end] ? 35 : 14, len * 0.45);
    let t = up[ei]![end] ? 3 : at.length === 2 ? 1.5 : 2.5;
    for (const q of at) {
      if (q.e === ei) continue;
      const [vx, vz] = dirs(q), cos = ux * vx + uz * vz, sin = Math.abs(ux * vz - uz * vx), hf = this.streets.edges[q.e]!.width / 2, he = e.width / 2;
      if (cos < -0.8) continue; // carries on opposite
      if (cos > 0.6 && at.length === 2 && !up[ei]![end] && !(e.fwd && e.back)) { t = Math.max(t, mouth(e.pts, end) + 6); continue; } // it turns back on itself around the end of a median: leave room for that
      if (cos > 0.6 && !up[ei]![end]) continue; // disentangled lane by lane further down
      if (cos > 0.6) {
        // two streets leaving side by side: the junction reaches to where they have really parted
        const cap = Math.min(70, len * 0.45), apart = (hf + he) * 0.96; let s = 3;
        for (; s < cap; s += 1) { const p = along(e.pts, end ? len - s : s); if (project(this.streets.edges[q.e]!.pts, p[0], p[1])[0] >= apart) break; }
        t = Math.max(t, s); continue;
      }
      if (up[ei]![end]) { t = Math.max(t, 5); continue; }
      t = Math.max(t, Math.min((hf + he * Math.max(0, cos)) / Math.max(0.35, sin) + (at.length === 2 ? 0 : 1.2), 24));
    }
    if (up[ei]![end] && alongValley(e.pts)) t = Math.max(t, kink(e.pts, end));
    const m = mouth(e.pts, end);
    if (m > 1 && m < 40 && at.length > 2 && !up[ei]![end]) t = Math.max(m + 0.8, Math.min(t, m + 3));
    // crosswalks belong in front of the stop line; the painted bar, where there is one, settles it
    const far = end ? e.a : e.b;
    for (const h of hits.get(ei) ?? []) { const s = end ? len - h.s : h.s; if (h.node === far && s > 9) continue; if (s < Math.min(46, len * 0.5)) t = Math.max(t, s + h.half + 1.4); }
    for (const b of bars) {
      if (Math.abs(b.x - e.pts[end ? e.pts.length - 2 : 0]!) > 60 || Math.abs(b.z - e.pts[end ? e.pts.length - 1 : 1]!) > 60) continue;
      const q = project(e.pts, b.x, b.z), s = end ? len - q[1] : q[1];
      if (q[0] < half && s < Math.min(46, len * 0.5) && s > t - 4 && s < t + 5 && Math.abs(b.ux * ux + b.uz * uz) < 0.45) { t = s + 0.3; break; }
    }
    return Math.min(t, len * 0.49);
  }

  /**
   * One half of a divided street whose recorded width reaches across the other half: find the strip that is really its
   * own, between the kerb and the middle line towards the neighbour, at every vertex of `mid`. Null if there is no such trouble.
   */
  private squeeze(ei: number, mid: number[], boxes: [number, number, number, number][], drivable: (e: RoadEdge) => boolean): [number, number][] | null {
    const E = this.streets.edges, e = E[ei]!; if (e.elev && e.cls === 'motorway' && e.fwd > 1 && alongValley(e.pts)) return null; // (its lanes stay where its lines are)
    const half = e.width / 2, near: number[] = [], n = mid.length / 2; let hit = 0;
    E.forEach((f, j) => { const a = boxes[ei]!, b = boxes[j]!, m = e.elev ? half + f.width / 2 : 9; if (j !== ei && drivable(f) && !!f.elev === !!e.elev && !(f.fwd && f.back) && b[0] < a[2] + m && b[2] > a[0] - m && b[1] < a[3] + m && b[3] > a[1] - m) near.push(j); });
    const out: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const x = mid[i * 2]!, z = mid[i * 2 + 1]!, p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1), dx = mid[q * 2]! - mid[p * 2]!, dz = mid[q * 2 + 1]! - mid[p * 2 + 1]!, l = hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
      let lo = 0, hi = 0; if (e.elev) { lo = -half; hi = half; } else while (hi < half + 6 && this.road.at(x - uz * (hi + 0.25), z + ux * (hi + 0.25))) hi += 0.25; if (!e.elev) while (lo > -half - 6 && this.road.at(x - uz * (lo - 0.25), z + ux * (lo - 0.25))) lo -= 0.25;
      for (const j of near) { const h = project(E[j]!.pts, x, z), hj = E[j]!.width / 2, share = e.elev ? half / (half + hj) : 0.5; if (h[0] > (e.elev ? half + hj : half) - 0.3) continue; const o = -(h[3] - x) * uz + (h[4] - z) * ux, t = along(E[j]!.pts, h[1]), same = t[2] * ux + t[3] * uz; if (Math.abs(same) < 0.8 || (h[0] > 0.8 && Math.abs(o) < h[0] * 0.9)) continue;
        // oncoming traffic is always to the left, even where both records share one line
        if (same < 0) { if (o < 1) { hit++; lo = Math.max(lo, o * share + (e.elev ? 0.4 : 0)); } } // (up there with a barrier between them)
        else if (h[0] > 0.8 && !e.elev) { hit++; if (o > 0) hi = Math.min(hi, o / 2); else lo = Math.max(lo, o / 2); } }
      const most = (e.fwd + e.back) * 4 + 1.5; out.push(hi > -lo ? [lo, Math.min(hi, lo + most)] : [Math.max(lo, hi - most), hi]);
    }
    if (hit < (e.elev ? 8 : n * 0.3)) return null;
    for (let r = 0; r < 14; r++) for (let i = 1; i < n - 1; i++) for (const k of [0, 1] as const) out[i]![k] = out[i]![k] * 0.5 + (out[i - 1]![k] + out[i + 1]![k]) * 0.25;
    return out;
  }

  /** Streetcars share the innermost lane: put it exactly on the rails and make room for them in the lanes beside it. `lanes[0]` is at the kerb. */
  private ontoTrack(lanes: Elem[], rails: RouteIndex): void {
    const top = lanes[lanes.length - 1]; if (!top) return;
    const p = top.pts, n = p.length / 2, off: number[] = []; let hit = 0;
    for (let i = 0; i < n; i++) { const [tx, tz] = headAt(p, i), o = rails.offset(p[i * 2]!, p[i * 2 + 1]!, tx, tz, 2.8); off.push(o); if (!Number.isNaN(o)) hit++; }
    if (hit < n * 0.5) return;
    // bridge gaps, then even out
    for (let i = 1; i < n; i++) if (Number.isNaN(off[i]!)) off[i] = off[i - 1]!;
    for (let i = n - 2; i >= 0; i--) if (Number.isNaN(off[i]!)) off[i] = off[i + 1]!;
    for (let r = 0; r < 4; r++) { const q = off.slice(); for (let i = 1; i < n - 1; i++) off[i] = q[i]! * 0.5 + (q[i - 1]! + q[i + 1]!) * 0.25; }
    top.pts = aside(p, off); top.flag |= F.Tram; top.full = polyLength(top.pts);
    for (let k = lanes.length - 2; k >= 0; k--) if (!this.makeRoom(lanes[k]!, lanes[k + 1]!, 3.05, 1.05)) break;
  }
  /** Moves a lane to the right, as far as the asphalt goes, until its middle lies `gap` metres beside that of the lane to its left. False = it had the room. */
  private makeRoom(lane: Elem, inner: Elem, gap: number, half: number): boolean {
    const q = lane.pts, by: number[] = []; let any = false;
    for (let i = 0; i < q.length / 2; i++) {
      const x = q[i * 2]!, z = q[i * 2 + 1]!, [tx, tz] = headAt(q, i), h = project(inner.pts, x, z), has = -(x - h[3]) * tz + (z - h[4]) * tx; let d = clamp(gap - has, 0, 2.4);
      while (d > 0 && !this.road.at(x - tz * (d + half), z + tx * (d + half))) d -= 0.2;
      by.push(Math.max(0, d)); if (d > 0.05) any = true;
    }
    if (!any) return false;
    for (let r = 0; r < 6; r++) { const w = by.slice(); for (let i = 1; i < by.length - 1; i++) by[i] = w[i]! * 0.5 + (w[i - 1]! + w[i + 1]!) * 0.25; }
    lane.pts = aside(q, by); lane.full = polyLength(lane.pts); return true;
  }

  /**
   * Streetcar lines as chains of elements: the lanes they share with cars, and own elements for everything else (curves
   * at junctions, reserved track). New lanes go to the end of `els`, new connectors are returned.
   */
  private layRails(els: Elem[], conns: Elem[], routes: readonly Route[]): { conns: Elem[]; chains: Step[][] } {
    const S = this.streets, made: Elem[] = [], tracks: Elem[] = [], chains: Step[][] = [], key = (x: number, z: number) => (Math.floor(x / 4) + 5000) * 20000 + Math.floor(z / 4) + 5000;
    if (!routes.length) return { conns: made, chains };
    const lanes = new Map<number, number[]>(), paths = new Map<number, number[]>();
    const put = (m: Map<number, number[]>, x: number, z: number, a: number, b: number) => { const k = key(x, z), c = m.get(k); if (c) c.push(a, b); else m.set(k, [a, b]); };
    const zebra = new Map<number, number[]>(); this.crossings.forEach((q, i) => { for (let t = 0; t < q.len; t += 2) put(zebra, q.ax + q.dx * t, q.az + q.dz * t, i, 0); });
    els.forEach((e, i) => { if (e.flag & (F.Bike | F.Elevated)) return; for (let k = 0; k < e.pts.length / 2; k++) put(lanes, e.pts[k * 2]!, e.pts[k * 2 + 1]!, i, k); });
    conns.forEach((e, i) => { if (e.flag & (F.Bike | F.Elevated)) return; for (let k = 0; k < e.pts.length / 2; k += 2) put(paths, e.pts[k * 2]!, e.pts[k * 2 + 1]!, i, k); });
    const own = S.edges.map((e, i) => ({ e, i })).filter(({ e }) => e.cls === 'pedestrian' && e.tram);
    const each = (m: Map<number, number[]>, x: number, z: number, r: number, cb: (a: number, b: number) => void) => { const q = Math.ceil(r / 4), cx = Math.floor(x / 4), cz = Math.floor(z / 4); for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) { const c = m.get((cx + a + 5000) * 20000 + cz + b + 5000); if (c) for (let k = 0; k < c.length; k += 2) cb(c[k]!, c[k + 1]!); } };
    const linked = new Map<string, Elem>();
    for (const c of conns) if (c.turn === TURN.Straight && !(c.flag & F.Bike)) linked.set(`${c.from}>${c.to}`, c);

    for (const r of routes) {
      const chain: Step[] = [], n = r.n, X = r.x, Z = r.z;
      const dirAt = (i: number): [number, number] => { const a = Math.max(0, Math.min(n - 1, i - 1)), b = Math.max(0, Math.min(n - 1, i + 1)), dx = X[b]! - X[a]!, dz = Z[b]! - Z[a]!, l = hypot(dx, dz) || 1; return [dx / l, dz / l]; };
      const laneAt = (i: number): [number, number] | null => { const [dx, dz] = dirAt(i), x = X[i]!, z = Z[i]!; let best = 1.6, hit: [number, number] | null = null; each(lanes, x, z, 2, (l, k) => { const p = els[l]!.pts, d = hypot(p[k * 2]! - x, p[k * 2 + 1]! - z); if (d >= best) return; const j = Math.min(p.length / 2 - 2, k), tx = p[j * 2 + 2]! - p[j * 2]!, tz = p[j * 2 + 3]! - p[j * 2 + 1]!; if ((tx * dx + tz * dz) / (hypot(tx, tz) || 1) < 0.92) return; best = d; hit = [l, k]; }); return hit; };
      const nearest = (x: number, z: number, from: number, to: number): [number, number] => { let b = from, d = Infinity; for (let i = Math.max(0, from); i <= Math.min(n - 1, to); i++) { const q = hypot(X[i]! - x, Z[i]! - z); if (q < d) { d = q; b = i; } } return [b, d]; };
      // 1. the car lanes the route uses, in order
      const used: Step[] = [];
      for (let i = 0; i < n; i++) {
        const h = laneAt(i); if (!h || (used.length && used[used.length - 1]!.el === els[h[0]])) continue;
        const e = els[h[0]]!, p = e.pts, len = polyLength(p), a = nearest(p[0]!, p[1]!, i - 12, i + 6), b = nearest(p[p.length - 2]!, p[p.length - 1]!, i, i + len + 12), begin = i < 3 && h[1] > 2;
        if (b[1] > 4.5 || (!begin && a[1] > 4.5) || b[0] - i < 9) continue; // only brushes past
        let bad = 0; for (let k = i; k < b[0]; k += 6) { const q = laneAt(k); if (!q || q[0] !== h[0]) bad++; } if (bad * 6 > (b[0] - i) * 0.4) continue;
        const s0 = begin ? b[0] - len : a[0]; if (used.length && s0 < used[used.length - 1]!.b) continue;
        used.push({ el: e, a: s0, b: b[0] }); i = b[0];
      }
      // 2. what lies between: junctions, and track of its own
      const blocked = new Int32Array(n).fill(-1);
      const boxes = (u: number, w: number): [number, number, number][] => {
        const out: [number, number, number][] = [], lit: CrossRec[] = [];
        for (let i = u; i <= w; i++) {
          const x = X[i]!, z = Z[i]!, [dx, dz] = dirAt(i); let node = -1;
          lit.length = 0; each(zebra, x, z, 3, (q) => { const c = this.crossings[q]!; if (c.signal && !lit.includes(c)) lit.push(c); });
          for (const q of lit) { const ox = x - q.ax, oz = z - q.az, t = ox * q.dx + oz * q.dz; if (t > 0 && t < q.len && Math.abs(-ox * q.dz + oz * q.dx) < q.half && Math.abs(dx * q.dx + dz * q.dz) < 0.7) node = this.junction[q.node]!; }
          each(paths, x, z, 3, (c, k) => { const p = conns[c]!.pts; if (hypot(p[k * 2]! - x, p[k * 2 + 1]! - z) < 2.6 && !(els[conns[c]!.from]!.flag & F.Trap)) node = conns[c]!.node; });
          each(lanes, x, z, 3, (l, k) => { const p = els[l]!.pts, j = Math.min(p.length / 2 - 2, k), tx = p[j * 2 + 2]! - p[j * 2]!, tz = p[j * 2 + 3]! - p[j * 2 + 1]!; if (hypot(p[k * 2]! - x, p[k * 2 + 1]! - z) < 2.4 && Math.abs(tx * dx + tz * dz) / (hypot(tx, tz) || 1) < 0.8) node = els[l]!.node; });
          blocked[i] = node; if (node < 0) continue;
          const last = out[out.length - 1]; if (last && i - last[1] < 13) last[1] = i; else out.push([i, i, node]);
        }
        // the crosswalks before and after belong to the junction
        for (const b of out) {
          for (const q of this.crossings) {
            const mx = q.ax + (q.dx * q.len) / 2 - X[b[0]]!, mz = q.az + (q.dz * q.len) / 2 - Z[b[0]]!; if (mx * mx + mz * mz > 60 * 60) continue;
            for (let i = Math.max(u, b[0] - 16); i <= Math.min(w, b[1] + 16); i++) {
              const ox = X[i]! - q.ax, oz = Z[i]! - q.az, t = ox * q.dx + oz * q.dz, d = Math.abs(-ox * q.dz + oz * q.dx); if (t < -0.5 || t > q.len + 0.5 || d > q.half + 0.6) continue;
              if (i < b[0]) b[0] = Math.max(u, i - 1); if (i > b[1]) b[1] = Math.min(w, i + 1);
            }
          }
          b[0] = Math.max(u, b[0] - 2); b[1] = Math.min(w, b[1] + 2);
        }
        for (let k = 1; k < out.length;) if (out[k]![0] - out[k - 1]![1] < 13) { out[k - 1]![1] = Math.max(out[k]![1], out[k - 1]![1]); out.splice(k, 1); } else k++;
        return out;
      };
      const legFor = (node: number, i: number): number => {
        const [dx, dz] = dirAt(i);
        for (const { e, i: ei } of own) for (const end of [0, 1] as const) {
          if (this.junction[end ? e.b : e.a] !== node) continue;
          const len = polyLength(e.pts), q = along(e.pts, end ? len - Math.min(6, len / 2) : Math.min(6, len / 2)), s = end ? 1 : -1;
          if ((q[2] * dx + q[3] * dz) * s > 0.85 && project(e.pts, X[i]!, Z[i]!)[0] < 5) return ei * 2 + end;
        }
        let best = -1, bd = 0.7; for (const l of this.legs) if (l && l.node === node && -(l.dx * dx + l.dz * dz) > bd) { bd = -(l.dx * dx + l.dz * dz); best = l.edge * 2 + l.end; }
        return best;
      };
      const piece = (a: number, b: number): number[] => { const p: number[] = []; for (let i = Math.max(0, a); i <= Math.min(n - 1, b); i++) p.push(X[i]!, Z[i]!); return p; };
      const track = (a: number, b: number, node: number, inside = false): Step => {
        // the same track may already exist for another line, cut at slightly different places
        for (const t of tracks) { const p = t.pts, u = nearest(p[0]!, p[1]!, a - 14, a + 14), w = nearest(p[p.length - 2]!, p[p.length - 1]!, b - 14, b + 14); if (u[1] < 1 && w[1] < 1 && w[0] > u[0] + 3) { let far = false; for (let k = 0; k < p.length && !far; k += 20) far = nearest(p[k]!, p[k + 1]!, a - 16, b + 16)[1] > 1.2; if (!far) return { el: t, a: u[0], b: w[0] }; } }
        const leg = node >= 0 ? legFor(node, b) : -1, lit = node >= 0 && leg >= 0 && !inside && this.members[node]!.some((m) => S.nodes[m]!.signal), p = piece(a, b);
        let edge = 0, bd = Infinity; const mid = (a + b) >> 1; for (const { e, i } of own) { const d = project(e.pts, X[mid]!, Z[mid]!)[0]; if (d < bd) { bd = d; edge = i; } }
        const el: Elem = { kind: LANE, flag: F.Rail | F.Tram | (b >= n - 1 ? F.Exit : 0), edge, dir: 0, idx: 0, cnt: 1, node, from: -1, to: -1, turn: 0, leg: Math.max(0, leg), pts: p, y: null, limit: 11.1, rule: lit ? RULE.Signal : RULE.Free, prio: 0, lead: 0, full: polyLength(p), cutA: 0, cutB: 0, whole: null };
        tracks.push(el); els.push(el); return { el, a, b };
      };
      const join = (from: Step, to: Step, node: number): void => {
        const f = els.indexOf(from.el), t = els.indexOf(to.el), k = `${f}>${t}`; let c = linked.get(k);
        if (!c) {
          const a = from.b, b = Math.max(to.a, a + 1), p = piece(a, b), h0 = dirAt(a), h1 = dirAt(b), phi = wrap(Math.atan2(h1[1], h1[0]) - Math.atan2(h0[1], h0[0])), m = p.length / 2;
          const e0 = from.el.pts, e1 = to.el.pts, ox = e0[e0.length - 2]! - p[0]!, oz = e0[e0.length - 1]! - p[1]!, qx = e1[0]! - p[p.length - 2]!, qz = e1[1]! - p[p.length - 1]!;
          for (let i = 0; i < m; i++) { const u = 1 - smooth(0, Math.min(10, m / 2), i), w = 1 - smooth(0, Math.min(10, m / 2), m - 1 - i); p[i * 2] = p[i * 2]! + ox * u + qx * w; p[i * 2 + 1] = p[i * 2 + 1]! + oz * u + qz * w; }
          c = { kind: CONN, flag: F.Rail, edge: -1, dir: 0, idx: 0, cnt: 1, node: node >= 0 ? node : Math.max(0, from.el.node), from: f, to: t, turn: Math.abs(phi) < 0.5 ? TURN.Straight : phi > 0 ? TURN.Right : TURN.Left, leg: from.el.leg, pts: p, y: null, limit: Math.abs(phi) < 0.3 ? 11.1 : 4.2, rule: from.el.rule, prio: 70, lead: 0, full: 0, cutA: 0, cutB: 0, whole: null };
          // a street that gets narrower behind the junction: cars in the lane with the tracks may go straight on as well and merge, or everybody in it waits for a gap to turn left with the streetcar behind them
          const on = c.turn === TURN.Straight && node >= 0 && to.el.cnt < from.el.cnt && !((from.el.flag | to.el.flag) & F.Rail) && this.arrow(from.el.pts) !== 5 ? conns.filter((q) => q.from === f && !(q.flag & (F.Bike | F.Rail))) : [];
          if (on.length && on.every((q) => q.turn === TURN.Left)) { c.flag = 0; c.idx = from.el.idx; c.cnt = from.el.cnt; }
          made.push(c); linked.set(k, c);
        }
        chain.push({ el: c, a: from.b, b: to.a });
      };
      const add = (s: Step, node: number) => { if (chain.length) join(chain[chain.length - 1]!, s, node); chain.push(s); };
      let u = 0;
      for (let k = 0; k <= used.length; k++) {
        const next = used[k], w = next ? Math.floor(next.a) : n - 1, before = chain.length > 0;
        if (w - u > 2) {
          const bx = boxes(u, w); let a = u, node = -1; if (!next && r.rimEnd) while (bx.length && bx[bx.length - 1]![1] > n - 5) bx.pop(); // out of the map, across whatever still meets there
          for (const b of bx) {
            // a stretch of its own track in front of this junction
            if (b[0] - a > 13 || (!before && a === u && b[0] - a > 4)) {
              if (before && a === u) a += 2;
              // between two halves of one junction there is no room to wait: the light in front of it counts for both
              const t = track(a, b[0], b[2], node === b[2] && b[0] - a < 34); if (chain.length) add(t, node); else chain.push(t); a = t.b;
            }
            a = Math.max(a, b[1]); node = b[2];
          }
          if (!next || w - a > 13) { if (chain.length && a === u) a += 2; if (n - 1 - a > 3 || next) { const t = track(a, next ? w - 2 : w, -1); if (chain.length) add(t, node); else chain.push(t); node = -1; } }
          if (next) add(next, node);
        } else if (next) add(next, next.el.node);
        if (next) u = next.b;
      }
      chains.push(chain);
    }
    return { conns: made, chains };
  }

  /** Two records of one street that both claim its full width put lanes on top of each other: close one of each pair. */
  private dropDoubles(els: Elem[]): void {
    const box = this.streets.edges.map((e) => boundsOf(e.pts)), boxOf = els.map((l) => boundsOf(l.pts));
    const E = this.streets.edges.length, open = (e: number, dir: number) => [...this.lanesOf[e]!].filter((l) => els[l]!.dir === dir && !(els[l]!.flag & (F.Bike | F.Trap)));
    for (let e = 0; e < E; e++) for (let f = e + 1; f < E; f++) {
      const A = box[e]!, B = box[f]!; if (!this.lanesOf[e]!.length || !this.lanesOf[f]!.length || A[0] > B[2] || B[0] > A[2] || A[1] > B[3] || B[1] > A[3]) continue;
      if (els[this.lanesOf[e]![0]!]!.flag & F.Elevated || els[this.lanesOf[f]![0]!]!.flag & F.Elevated) continue;
      for (const i of this.lanesOf[e]!) for (const j of this.lanesOf[f]!) {
        const a = els[i]!, b = els[j]!; if ((a.flag | b.flag) & F.Trap) continue;
        const both = (a.flag & F.Bike ? 1 : 0) + (b.flag & F.Bike ? 1 : 0), D = both === 2 ? 0.7 : both ? 1.1 : 1.9, q = boxOf[j]!, x0 = q[0] - D, z0 = q[1] - D, x1 = q[2] + D, z1 = q[3] + D; let hit = 0;
        // streets that merely cross meet in a few points: most of a lies outside the box around b
        for (let k = 0; k < a.pts.length; k += 8) { const x = a.pts[k]!, z = a.pts[k + 1]!; if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && within(b.pts, x, z, D)) hit++; }
        if (hit * 6 < 27) continue;
        const na = a.flag & F.Bike ? 0 : open(e, a.dir).length, nb = b.flag & F.Bike ? 0 : open(f, b.dir).length;
        // the record with the more generous lanes is the one that measured the whole street
        const wa = this.layouts[e]!.laneW, wb = this.layouts[f]!.laneW, first = both === 2 || (nb < 2 ? true : na < 2 ? false : Math.abs(wa - wb) > 0.4 ? wa > wb : na >= nb);
        if (both === 1) (a.flag & F.Bike ? a : b).flag |= F.Trap; else if (first) { if (na !== 1) a.flag |= F.Trap; } else if (nb > 1) b.flag |= F.Trap;
      }
    }
  }

  /** Pull lane ends back until no path across the junction, and no lane of another street, touches a car standing in them. */
  private clearEnds(els: Elem[], legs: Leg[], conns: Elem[]): boolean {
    const near = (el: Elem, atEnd: boolean): number[] => { const p = el.pts, n = Math.min(p.length / 2, 24), out: number[] = []; for (let k = 0; k < n; k++) { const i = atEnd ? p.length - 2 - k * 2 : k * 2; out.push(p[i]!, p[i + 1]!); } return out; };
    interface End { id: number; el: Elem; leg: Leg; atEnd: boolean; q: number[] }
    const ends: End[] = [];
    for (const l of legs) {
      for (const i of l.in) ends.push({ id: i, el: els[i]!, leg: l, atEnd: true, q: near(els[i]!, true) });
      for (const i of l.out) ends.push({ id: i, el: els[i]!, leg: l, atEnd: false, q: near(els[i]!, false) });
      if (l.bikeIn >= 0) ends.push({ id: l.bikeIn, el: els[l.bikeIn]!, leg: l, atEnd: true, q: near(els[l.bikeIn]!, true) });
      if (l.bikeOut >= 0) ends.push({ id: l.bikeOut, el: els[l.bikeOut]!, leg: l, atEnd: false, q: near(els[l.bikeOut]!, false) });
    }
    let changed = false;
    const box = (p: ArrayLike<number>) => boundsOf(p), endBox = ends.map((q) => box(q.q)), connBox = conns.map((c) => box(c.pts)), apart = (a: number[], b: number[]) => a[0]! > b[2]! + 2.2 || b[0]! > a[2]! + 2.2 || a[1]! > b[3]! + 2.2 || b[1]! > a[3]! + 2.2;
    const cuts = ends.map((a, ai) => {
      if (a.el.flag & F.Trap || endY(a.el, a.atEnd) > 3.2) return 0;
      const full = polyLength(a.el.pts), max = Math.min(30, full * 0.45); let deep = -1;
      const bikeA = (a.el.flag & F.Bike) !== 0, test = (q: ArrayLike<number>, step: number, D: number) => {
        for (let k = a.q.length / 2 - 1; k > deep; k--) { const x = a.q[k * 2]!, z = a.q[k * 2 + 1]!; for (let i = 0; i < q.length; i += step) { const dx = q[i]! - x, dz = q[i + 1]! - z; if (dx * dx + dz * dz < D * D) { deep = k; return; } } }
      };
      for (let ci = 0; ci < conns.length; ci++) {
        const c = conns[ci]!; if (apart(endBox[ai]!, connBox[ci]!) || c.from === a.id || c.to === a.id || els[c.from]!.flag & F.Trap || els[c.to]!.flag & F.Trap) continue;
        const bikeC = (c.flag & F.Bike) !== 0; if (bikeA !== bikeC && (els[c.from]!.edge === a.el.edge || els[c.to]!.edge === a.el.edge)) continue;
        test(c.pts, 4, bikeA && bikeC ? 0.8 : bikeA || bikeC ? 1.35 : 2.1);
      }
      for (let bi = 0; bi < ends.length; bi++) { const b = ends[bi]!; if (apart(endBox[ai]!, endBox[bi]!) || b.leg === a.leg || b.el.edge === a.el.edge || b.el.flag & F.Trap) continue; const bikeB = (b.el.flag & F.Bike) !== 0; test(b.q, 2, bikeA && bikeB ? 0.8 : bikeA || bikeB ? 1.35 : 2.1); }
      return deep < 0 ? 0 : Math.min(max, deep * 1.5 + 1.2);
    });
    // turns need room for an arc: the straight runs before and after the corner must be long enough
    const at = new Map<number, number>(); ends.forEach((a, i) => at.set(a.id * 2 + (a.atEnd ? 1 : 0), i));
    if (legs.length > 2) for (const c of conns) {
      if (c.flag & F.Trap || endY(els[c.from]!, true) > 0.6) continue;
      const a = els[c.from]!.pts, b = els[c.to]!.pts, La = polyLength(a), qa = along(a, La - Math.min(2, La)), qb = along(b, Math.min(2, polyLength(b))), n = a.length;
      const px = a[n - 2]!, pz = a[n - 1]!, qx = b[0]!, qz = b[1]!; let hx = px - qa[0], hz = pz - qa[1], gx = qb[0] - qx, gz = qb[1] - qz; const l0 = hypot(hx, hz) || 1, l1 = hypot(gx, gz) || 1; hx /= l0; hz /= l0; gx /= l1; gz /= l1;
      const det = hx * gz - hz * gx, phi = Math.abs(Math.atan2(det, hx * gx + hz * gz)); if (phi < 0.45 || phi > 2.6) continue;
      const need = Math.min(9, (c.flag & F.Bike ? 1.9 : 5) * Math.tan(phi / 2)), t = ((qx - px) * gz - (qz - pz) * gx) / det, back = -((qx - px) * hz - (qz - pz) * hx) / det;
      const i = at.get(c.from * 2 + 1), j = at.get(c.to * 2);
      if (i !== undefined && t < need) cuts[i] = Math.max(cuts[i]!, Math.min(14, need - t));
      if (j !== undefined && back < need) cuts[j] = Math.max(cuts[j]!, Math.min(14, need - back));
    }
    ends.forEach((a, i) => {
      const c = cuts[i]!; if (c < 0.6) return;
      const full = polyLength(a.el.pts), done = a.atEnd ? a.el.cutB : a.el.cutA, room = Math.min(full - 9, (a.el.y ? 75 : 34) - done); if (room < 0.6) return;
      const cut = Math.min(c, room); a.el.whole ??= a.el.pts; if (a.atEnd) a.el.cutB += cut; else a.el.cutA += cut; a.el.pts = a.atEnd ? cutLine(a.el.pts, 0, full - cut) : cutLine(a.el.pts, cut, full);
      const y = a.el.y; if (y) { const q0 = a.atEnd ? 0 : cut / full, q1 = a.atEnd ? 1 - cut / full : 1; a.el.y = y.map((_, k) => sampleY(y, q0 + ((q1 - q0) * k) / Math.max(1, y.length - 1))); }
      if (!a.atEnd) a.el.lead += cut; changed = true;
    });
    return changed;
  }

  /** The arrow painted at the end of a lane: 4 straight on, 5 left, 6 right as in MarkingRec.t, or 0. */
  private arrow(p: readonly number[]): number {
    const k = p.length - 2, x = p[k]!, z = p[k + 1]!, dx = x - p[k - 2]!, dz = z - p[k - 1]!, l = hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    for (const m of (this.arrows ??= this.streets.markings.filter((q) => q.t >= 4 && q.t <= 6))) {
      const ax = m.p[0]! - x, az = m.p[1]! - z; if (Math.abs(ax) > 36 || Math.abs(az) > 36 || ux * m.p[2]! + uz * m.p[3]! < 0.9) continue;
      const on = ax * ux + az * uz; if (on < 3 && on > -36 && Math.abs(ax * uz - az * ux) < 1.1) return m.t;
    }
    return 0;
  }
  private arrows: StreetsFile['markings'] | null = null;

  private connect(els: Elem[], out: Elem[], node: number, legs: Leg[], signal: boolean): void {
    const S = this.streets, plain = legs.length === 2;
    // --- who has to give way?
    const ins = legs.filter((l) => l.in.length || l.bikeIn >= 0);
    const weight = (l: Leg) => l.cls * 10 + Math.min(4, S.edges[l.edge]!.fwd + S.edges[l.edge]!.back) + (S.edges[l.edge]!.cls === 'motorway' && S.edges[l.edge]!.fwd + S.edges[l.edge]!.back === 1 ? -9 : 0);
    let rule: (l: Leg) => number = () => RULE.Free;
    let major = new Set<Leg>(legs);
    if (signal) rule = () => RULE.Signal;
    else if (legs.length > 2 && ins.length > 1) {
      const top = Math.max(...legs.map((l) => l.cls)), name = (l: Leg) => S.edges[l.edge]!.name, ramp = legs.some((l) => l.cls === CLASS_ID.motorway);
      if (ramp) {
        const best = Math.max(...ins.map(weight));
        major = new Set(ins.filter((l) => weight(l) === best)); rule = (l) => (major.has(l) ? RULE.Free : RULE.Yield);
      } else {
        // as painted: the smaller street stops; among equals everybody does, except along the through street of a T
        rule = (l) => (l.cls < top ? RULE.Stop : top >= CLASS_ID.secondary ? RULE.Free : legs.length >= 4 ? RULE.AllWay : legs.some((o) => o !== l && name(o) === name(l)) ? RULE.Free : RULE.Stop);
        major = new Set(legs.filter((l) => rule(l) !== RULE.Stop));
      }
    }
    for (const l of legs) for (const i of [...l.in, l.bikeIn]) if (i >= 0) els[i]!.rule = rule(l);

    for (const A of legs) {
      if (!A.in.length && A.bikeIn < 0) continue;
      const hx = -A.dx, hz = -A.dz, vast = A.cls === CLASS_ID.motorway && alongValley(this.streets.edges[A.edge]!.pts);
      const opts = legs.filter((B) => B !== A).map((B) => { const cr = hx * B.dz - hz * B.dx, dt = hx * B.dx + hz * B.dz; return { B, phi: Math.atan2(cr, dt), turn: TURN.Straight as number }; }).filter((o) => ((o.phi > (vast ? -2.1 : -2.6) && o.phi < (vast ? 2.1 : 2.25)) || plain) && (o.B.out.length || o.B.bikeOut >= 0));
      if (!plain) {
        const st = opts.filter((o) => Math.abs(o.phi) < 0.66 && o.B.out.length).sort((a, b) => Math.abs(a.phi) - Math.abs(b.phi))[0];
        for (const o of opts) o.turn = Math.abs(o.phi) < 0.27 || o === st ? TURN.Straight : o.phi > 0 ? TURN.Right : TURN.Left;
      }
      const cars = opts.filter((o) => o.B.out.length), n = A.in.length;
      const has = (t: number) => cars.some((o) => o.turn === t), sEx = has(TURN.Straight), lEx = has(TURN.Left), rEx = has(TURN.Right);
      const base = rule(A) === RULE.AllWay ? 30 : major.has(A) ? 60 : 20;
      const prio = (t: number) => base + (t === TURN.Straight ? 6 : t === TURN.Right ? 4 : 0);
      const add = (from: number, to: number, turn: number, flag: number) => {
        const a = els[from]!, b = els[to]!, p = this.corner(a, b, turn, !!(flag & F.Bike));
        const y = a.y || b.y ? [a.y ? a.y[a.y.length - 1]! : 0, b.y ? b.y[0]! : 0] : null;
        out.push({ kind: CONN, flag, edge: -1, dir: 0, idx: a.idx, cnt: a.cnt, node, from, to, turn, leg: a.leg, pts: p, y, limit: Math.min(Math.max(a.limit, b.limit), turn === TURN.Straight ? 99 : 9), rule: a.rule, prio: prio(turn), lead: 0, full: 0, cutA: 0, cutB: 0, whole: null });
      };
      // a lane with an arrow to one side belongs to those who turn, as long as the others have a lane left
      const told = n > 1 && !plain ? A.in.map((id) => this.arrow(els[id]!.pts)) : [], side = told.map((t) => (t === 5 && lEx) || (t === 6 && rEx)), own = side.includes(false) ? side : [];
      const done = new Set<number>(), lat = (id: number, first: boolean) => { const p = els[id]!.pts, k = first ? 0 : p.length - 2; return p[k]! * -hz + p[k + 1]! * hx; };
      const link = (i: number, o: (typeof cars)[number], j: number) => { const k = A.in[i]! * 100000 + o.B.out[j]!; if (!done.has(k)) { done.add(k); add(A.in[i]!, o.B.out[j]!, o.turn, (els[A.in[i]!]!.flag | els[o.B.out[j]!]!.flag) & F.Elevated); } };
      const ahead = cars.filter((o) => Math.abs(o.phi) < 0.6), fork = n > 0 && ahead.length > 1 && (A.cls === CLASS_ID.motorway || ins.length === 1);
      if (fork) {
        // a fork: every lane continues where it already points, nobody crosses over
        const all = ahead.flatMap((o) => o.B.out.map((id, j) => ({ o, j, q: lat(id, true) }))).sort((a, b) => b.q - a.q), me = A.in.map((id) => lat(id, false));
        const near = me.map((q) => all.reduce((b, t, k) => (Math.abs(t.q - q) < Math.abs(all[b]!.q - q) ? k : b), 0)); for (let i = 1; i < n; i++) near[i] = Math.max(near[i]!, near[i - 1]!);
        near.forEach((k, i) => link(i, all[k]!.o, all[k]!.j));
        all.forEach((t, k) => { if (!near.includes(k)) { let i = 0; for (let q = 1; q < n; q++) if (Math.abs(me[q]! - t.q) < Math.abs(me[i]! - t.q)) i = q; link(i, t.o, t.j); } });
      }
      if (n) for (const o of cars) {
        const m = o.B.out.length;
        if (fork && ahead.includes(o)) continue;
        if (plain && Math.abs(o.phi) > 2.6) { link(0, o, 0); continue; } // back the way it came: only the kerb lane is far enough away
        if (o.turn === TURN.Straight) {
          // line lanes up by where they really are on the road
          const q = (id: number, first: boolean) => { const p = els[id]!.pts, k = first ? 0 : p.length - 2; return p[k]! * -o.B.dz + p[k + 1]! * o.B.dx; };
          let shiftBy = 0, best = Infinity;
          for (let s = -(n - 1); s <= m - 1; s++) {
            let d = 0, c = 0;
            for (let i = 0; i < n; i++) { if (own[i]) continue; const j = i + s; if (j < 0 || j >= m) d += 2.4; else { d += Math.abs(q(A.in[i]!, false) - q(o.B.out[j]!, true)); c++; } }
            if (c && d < best) { best = d; shiftBy = s; }
          }
          for (let i = 0; i < n; i++) {
            if (own[i]) continue; const j = i + shiftBy, out = j < 0 || j >= m;
            // a lane without a continuation becomes a turning lane if there is something to turn into
            if (out && ((i === n - 1 && lEx && n > 1) || (i === 0 && rEx && n > 1))) continue;
            link(i, o, clamp(j, 0, m - 1));
          }
          if (n < m && plain) for (let j = 0; j < m; j++) if (![...done].some((k) => k % 100000 === o.B.out[j])) link(clamp(j - shiftBy, 0, n - 1), o, j);
        } else if (o.turn === TURN.Right) {
          link(0, o, 0);
          if (((!sEx && n >= 3) || (own[1] && told[1] === 6)) && m >= 2) link(1, o, 1);
        } else {
          link(n - 1, o, m - 1);
          if (((!sEx && n >= 3) || (own[n - 2] && told[n - 2] === 5)) && m >= 2) link(n - 2, o, m - 2);
        }
      }
      // nobody gets stuck: every lane needs somewhere to go
      for (let i = 0; i < n; i++) if (cars.length && !out.some((e) => e.from === A.in[i])) {
        const o = [...cars].sort((p, q) => Math.abs(p.phi) - Math.abs(q.phi))[0]!; link(i, o, clamp(i, 0, o.B.out.length - 1));
      }
      if (A.bikeIn >= 0) {
        const b = opts.filter((o) => o.B.bikeOut >= 0), fwd = b.some((o) => o.turn !== TURN.Left);
        for (const o of b) if (o.turn !== TURN.Left || !fwd) add(A.bikeIn, o.B.bikeOut, o.turn, F.Bike);
      }
    }
  }

  /** Of these connections those between the lanes that belong together (lowlanes.ts), and the ones that are missing. */
  private straightOn(els: Elem[], made: Elem[], only: ReadonlySet<string>): Elem[] {
    const out = made.filter((c) => only.has(`${c.from},${c.to}`)), has = new Set(out.map((c) => `${c.from},${c.to}`));
    for (const k of only) { if (has.has(k)) continue; const [from, to] = k.split(',').map(Number) as [number, number], like = made.find((c) => c.from === from) ?? made[0], a = els[from]!, b = els[to]!; if (!like) continue; out.push({ ...like, from, to, turn: TURN.Straight, idx: a.idx, cnt: a.cnt, leg: a.leg, rule: a.rule, pts: this.path(a, b, TURN.Straight, false), y: [a.y?.at(-1) ?? 0, b.y?.[0] ?? 0], limit: Math.max(a.limit, b.limit) }); }
    return out;
  }

  /** A turn between lanes that were cut back a long way stays on their lines and turns where they really meet. */
  private corner(a: Elem, b: Elem, turn: number, bike: boolean): number[] {
    if (turn === TURN.Straight || (a.cutB < 9 && b.cutA < 9)) return this.path(a, b, turn, bike);
    const A = a.whole ?? a.pts, B = b.whole ?? b.pts, La = polyLength(A), Lb = polyLength(B), need = bike ? 1.9 : 6; let best: number[] | null = null, len = Infinity;
    for (let u = a.cutB; ; u = Math.max(0, u - 4)) {
      for (let w = b.cutA; ; w = Math.max(0, w - 4)) {
        const pa = cutLine(A, 0, La - u), pb = cutLine(B, w, Lb), qa = along(A, La - u - 1), qb = along(B, w + 1), det = qa[2] * qb[3] - qa[3] * qb[2], px = pa[pa.length - 2]!, pz = pa[pa.length - 1]!, dx = pb[0]! - px, dz = pb[1]! - pz, phi = Math.abs(Math.atan2(det, qa[2] * qb[2] + qa[3] * qb[3]));
        const T = need * Math.tan(Math.min(phi, 2.4) / 2), t = (dx * qb[3] - dz * qb[2]) / det, back = -(dx * qa[3] - dz * qa[2]) / det;
        if (phi > 0.3 && t > T && back > T) {
          const m = this.path({ ...a, pts: pa }, { ...b, pts: pb }, turn, bike), L = t + back + (a.cutB - u) + (b.cutA - w);
          if (L < len - 1) { len = L; best = [...cutLine(A, La - a.cutB, La - u).slice(0, a.cutB - u > 0.3 ? -2 : 0), ...m, ...cutLine(B, w, b.cutA).slice(b.cutA - w > 0.3 ? 2 : 1e9)]; }
        }
        if (w === 0) break;
      }
      if (u === 0) break;
    }
    return best ? relax(resample(best, 0.5), 4) : this.path(a, b, turn, bike);
  }

  /** Shape of a connector: straight run, arc, straight run, with the corners of the curvature rounded off. */
  private path(a: Elem, b: Elem, turn: number, bike: boolean): number[] {
    const n = a.pts.length, p0x = a.pts[n - 2]!, p0z = a.pts[n - 1]!, p1x = b.pts[0]!, p1z = b.pts[1]!;
    const La = polyLength(a.pts), qa = along(a.pts, La - Math.min(2, La)), qb = along(b.pts, Math.min(2, polyLength(b.pts)));
    let h0x = p0x - qa[0], h0z = p0z - qa[1], h1x = qb[0] - p1x, h1z = qb[1] - p1z;
    const l0 = hypot(h0x, h0z) || 1, l1 = hypot(h1x, h1z) || 1; h0x /= l0; h0z /= l0; h1x /= l1; h1z /= l1;
    const dist = hypot(p1x - p0x, p1z - p0z), phi = Math.abs(Math.atan2(h0x * h1z - h0z * h1x, h0x * h1x + h0z * h1z));
    if (dist < 0.3) return [p0x, p0z, p0x + h0x * 0.3, p0z + h0z * 0.3];
    const back = phi > 2.6 && dist > 2 ? this.turnBack(p0x, p0z, h0x, h0z, p1x, p1z, bike) : null; if (back) return back;
    if (!bike && phi > 0.9 && b.flag & F.Tram && inValley(p0x, p0z)) {
      // a lane that begins in the bend of its rails: whoever turns into it first comes in line with the street, or the turn would swing out over the far corner
      const g = along(b.pts, Math.min(14, polyLength(b.pts) / 2)), det = h0x * h1z - h0z * h1x, dg = h0x * g[3] - h0z * g[2], t = ((p1x - p0x) * h1z - (p1z - p0z) * h1x) / det, tg = ((p1x - p0x) * g[3] - (p1z - p0z) * g[2]) / dg;
      if (tg > 3 && t - tg > 3) {
        const mx = h1x + g[2], mz = h1z + g[3], m = 9 / (hypot(mx, mz) || 1), qx = p1x - mx * m, qz = p1z - mz * m, first = this.path(a, { ...b, flag: 0, pts: [qx, qz, qx + g[2] * 4, qz + g[3] * 4] }, turn, bike), rest: number[] = [];
        for (let i = 1; i <= 16; i++) { const s = i / 16, r = 1 - s, c0 = r * r * r, c1 = 3 * r * r * s, c2 = 3 * r * s * s, c3 = s * s * s; rest.push(qx * c0 + (qx + g[2] * 3.4) * c1 + (p1x - h1x * 3.4) * c2 + p1x * c3, qz * c0 + (qz + g[3] * 3.4) * c1 + (p1z - h1z * 3.4) * c2 + p1z * c3); }
        return relax(resample([...first, ...rest], 0.5), 4);
      }
    }
    if (phi > 0.2) {
      const det = h0x * h1z - h0z * h1x, t = ((p1x - p0x) * h1z - (p1z - p0z) * h1x) / det, u = ((p1x - p0x) * h0z - (p1z - p0z) * h0x) / det; // p0 + t h0 = p1 - (-u) h1
      const rest = -u;
      if (t > 0.4 && rest > 0.4) {
        const room = Math.min(t, rest), tan = Math.tan(phi / 2), cx = p0x + h0x * t, cz = p0z + h0z * t;
        const build = (T: number) => {
          const R = T / tan, sgn = det > 0 ? 1 : -1, sx = cx - h0x * T, sz = cz - h0z * T, ox = sx - h0z * sgn * R, oz = sz + h0x * sgn * R, p = [p0x, p0z];
          const m = Math.max(3, Math.ceil((R * phi) / 0.6));
          for (let k = 0; k <= m; k++) { const g = (phi * k) / m, c = Math.cos(g), s = Math.sin(g) * sgn; const rx = sx - ox, rz = sz - oz; p.push(ox + rx * c - rz * s, oz + rx * s + rz * c); }
          p.push(p1x, p1z);
          return relax(resample(p, 0.5), 8);
        };
        // take the widest arc whose inner side stays on the asphalt
        const side = det > 0 ? 1 : -1, want = bike ? [6, 4.5, 3.4, 2.4, 1.6] : turn === TURN.Left ? [9, 8, 7, 6] : [14, 11, 9, 7.5, 6.5, 5.5, 4.5], inner = bike ? 0.35 : 1.25;
        let best: number[] | null = null, bad = Infinity;
        for (const R of want) {
          const T = Math.min(room, R * tan), p = build(T);
          let off = 0;
          for (let i = 2; i < p.length - 2; i += 2) { const dx = p[i + 2]! - p[i - 2]!, dz = p[i + 3]! - p[i - 1]!, l = hypot(dx, dz) || 1; if (!this.road.at(p[i]! - (dz / l) * side * inner, p[i + 1]! + (dx / l) * side * inner)) off++; }
          if (off < bad - 0.5) { bad = off; best = p; }
          if (off === 0) break;
        }
        return best!;
      }
    }
    // nearly straight, or an awkward bend: a cubic
    const k = dist * (phi > 1 ? 0.55 : 0.4), p: number[] = [], m = Math.max(4, Math.ceil(dist / 0.4));
    for (let i = 0; i <= m; i++) {
      const s = i / m, r = 1 - s, c0 = r * r * r, c1 = 3 * r * r * s, c2 = 3 * r * s * s, c3 = s * s * s;
      p.push(p0x * c0 + (p0x + h0x * k) * c1 + (p1x - h1x * k) * c2 + p1x * c3, p0z * c0 + (p0z + h0z * k) * c1 + (p1z - h1z * k) * c2 + p1z * c3);
    }
    return p;
  }

  /** Around the end of a median: straight on, half a circle (two quarters when it is wide), straight back. Null where that does not fit on the asphalt. */
  private turnBack(x0: number, z0: number, hx: number, hz: number, x1: number, z1: number, bike: boolean): number[] | null {
    const side = -(x1 - x0) * hz + (z1 - z0) * hx > 0 ? 1 : -1, nx = -hz * side, nz = hx * side, wide = (x1 - x0) * nx + (z1 - z0) * nz, on = (x1 - x0) * hx + (z1 - z0) * hz, R = Math.min(wide / 2, 6), room = bike ? 0.4 : 1.15;
    for (let d = Math.max(0, on) + 0.5; d < 12; d += 0.5) {
      const p = [x0, z0], put = (u: number, v: number) => p.push(x0 + hx * u + nx * v, z0 + hz * u + nz * v); for (let k = 0; k <= 8; k++) { const g = (k / 8) * (Math.PI / 2); put(d + Math.sin(g) * R, R - Math.cos(g) * R); }
      for (let k = 0; k <= 8; k++) { const g = (k / 8) * (Math.PI / 2); put(d + Math.cos(g) * R, wide - R + Math.sin(g) * R); } p.push(x1, z1);
      const q = relax(resample(p, 0.5), 4); let off = 0; for (let i = 2; i < q.length - 2; i += 2) { const dx = q[i + 2]! - q[i - 2]!, dz = q[i + 3]! - q[i - 1]!, l = hypot(dx, dz) || 1; for (const o of [-room, room]) if (!this.road.at(q[i]! - (dz / l) * o, q[i + 1]! + (dx / l) * o)) off++; }
      if (!off) return q;
    }
    return null;
  }

  private conflict(a: number, b: number, out: { o: number; k: number; a0: number; a1: number; b0: number; b1: number }[][]): void {
    { const ux = this.cx[a]! - this.cx[b]!, uz = this.cz[a]! - this.cz[b]!, r = this.cr[a]! + this.cr[b]! + 2.5; if (ux * ux + uz * uz > r * r) return; } // most pairs are nowhere near each other
    const { X, Z, Y } = this, pa = this.p0[a]!, pb = this.p0[b]!, na = this.pn[a]!, nb = this.pn[b]!;
    const bikes = (this.flag[a]! & F.Bike ? 1 : 0) + (this.flag[b]! & F.Bike ? 1 : 0), rail = (this.flag[a]! | this.flag[b]!) & F.Rail, D = bikes === 2 ? 0.8 : bikes === 1 ? 1.45 : rail ? 2.5 : 2.35, D2 = D * D;
    if (hypot(this.cx[a]! - this.cx[b]!, this.cz[a]! - this.cz[b]!) > this.cr[a]! + this.cr[b]! + D) return;
    if (Math.abs(Y[pa + (na >> 1)]! - Y[pb + (nb >> 1)]!) > 3) return;
    if (bikes === 1 && this.turn[a] === TURN.Straight && this.turn[b] === TURN.Straight && this.edge[this.from[a]!] === this.edge[this.from[b]!] && this.dir[this.from[a]!] === this.dir[this.from[b]!] && this.edge[this.to[a]!] === this.edge[this.to[b]!] && this.beside[a] === b) return; // side by side
    if (bikes === 1 && this.leg[a] === this.leg[b]) {
      // cycle path beside the lane: they only meet if one turns across the other
      const bk = this.flag[a]! & F.Bike ? a : b, car = a + b - bk, hand = (i: number) => (this.turn[i] === TURN.Right ? 1 : this.turn[i] === TURN.Left ? -1 : 0), h = this.heading(car, 0);
      const right = -(X[this.p0[bk]!]! - X[this.p0[car]!]!) * h[1] + (Z[this.p0[bk]!]! - Z[this.p0[car]!]!) * h[0] > 0, d = hand(bk) - hand(car);
      if (right ? d > 0 : d < 0) return;
    }
    let a0 = Infinity, a1 = -1, b0 = Infinity, b1 = -1;
    for (let i = 0; i < na; i++) {
      const x = X[pa + i]!, z = Z[pa + i]!;
      for (let j = 0; j < nb; j++) {
        const dx = X[pb + j]! - x, dz = Z[pb + j]! - z, d = dx * dx + dz * dz;
        if (d < D2) { if (i < a0) a0 = i; if (i > a1) a1 = i; if (j < b0) b0 = j; if (j > b1) b1 = j; }
        else if (d > (D + 8) * (D + 8)) j += Math.floor((Math.sqrt(d) - D) / this.ds[b]!) - 2;
      }
    }
    if (a1 < 0) return;
    const sa = this.ds[a]!, sb = this.ds[b]!;
    const k = this.from[a] === this.from[b] ? CF.Diverge : this.to[a] === this.to[b] ? CF.Merge : CF.Cross;
    if (k === CF.Diverge) { a0 = b0 = 0; }
    if (k === CF.Merge) { a1 = na - 1; b1 = nb - 1; }
    out[a]!.push({ o: b, k, a0: a0 * sa, a1: a1 * sa, b0: b0 * sb, b1: b1 * sb });
    out[b]!.push({ o: a, k, a0: b0 * sb, a1: b1 * sb, b0: a0 * sa, b1: a1 * sa });
  }
}

/** Two raised roads that cut across each other between junctions, at about the same height. */
interface Cut { major: number; minor: number; /** The end of the wider road that is nearest, and how far from there the crossing reaches. */ end: 0 | 1; reach: number; /** Along the narrow road: where to wait, and where it is over. */ s0: number; s1: number; from: number; to: number; path: number[]; y: number[] }
/** Nobody drew a junction there, so without this they would drive through one another. The narrow one-way road waits for the wider one. */
function raisedCrossings(edges: readonly RoadEdge[], high: readonly boolean[], L: readonly number[]): Cut[] {
  const up = edges.flatMap((_, i) => (high[i] ? [i] : [])), out: Cut[] = [];
  for (const major of up) for (const minor of up) {
    const A = edges[major]!, B = edges[minor]!; if (major === minor || B.fwd !== 1 || B.back || A.fwd + A.back < 2 || [A.a, A.b].some((n) => n === B.a || n === B.b)) continue;
    let run = 0; for (let i = 0; i + 3 < B.pts.length; i += 2) {
      const ax = B.pts[i]!, az = B.pts[i + 1]!, dx = B.pts[i + 2]! - ax, dz = B.pts[i + 3]! - az, l = hypot(dx, dz) || 1, h = segHit(A.pts, ax, az, ax + dx, az + dz);
      if (h) {
        const s = run + h.u, q = along(A.pts, h.s), sin = Math.max(0.4, Math.abs(q[2] * dz - q[3] * dx) / l), end = h.s < L[major]! / 2 ? 0 : 1, w = (A.width / 2) / sin + 2;
        const level = Math.abs(sampleY(A.elev!, h.s / L[major]!) - (B.elev![i / 2]! + (B.elev![i / 2 + 1]! - B.elev![i / 2]!) * (h.u / l))) < 1.6, far = end ? L[major]! - h.s : h.s;
        if (level && far < 45 && s - w > 20 && L[minor]! - s - w > 20) out.push({ major, minor, end, reach: far + B.width / 2 / sin + 2, s0: s - w, s1: s + w, from: -1, to: -1, path: [], y: [] });
      }
      run += l;
    }
  }
  return out;
}

/** One element of a streetcar line and the stretch of the route it covers. */
interface Step { el: Elem; a: number; b: number }

// ------------------------------------------------------------------------------------------------ helpers

/** Where a crosswalk lies on a street; `node` = the junction it belongs to. */
interface Zebra { s: number; half: number; node: number }
interface Bar { x: number; z: number; /** along the bar */ ux: number; uz: number }
/** Painted stop bars: thin white quads lying across the lanes. */
function stopBars(s: StreetsFile): Bar[] {
  const out: Bar[] = [];
  for (const m of s.markings) if (m.t === 2 && m.p.length === 8) {
    const p = m.p, ax = p[2]! - p[0]!, az = p[3]! - p[1]!, bx = p[4]! - p[2]!, bz = p[5]! - p[3]!, la = hypot(ax, az), lb = hypot(bx, bz), long = Math.max(la, lb), short = Math.min(la, lb);
    if (Math.abs(short - 0.44) > 0.06 || long < 2) continue; // ladder rungs are 0.52 m
    out.push({ x: (p[0]! + p[2]! + p[4]! + p[6]!) / 4, z: (p[1]! + p[3]! + p[5]! + p[7]!) / 4, ux: (la > lb ? ax : bx) / long, uz: (la > lb ? az : bz) / long });
  }
  return out;
}

/** Distance from an edge's end node to the junction mouth the baker put into the polyline (its first inner vertex). */
function mouth(p: number[], end: number): number {
  if (p.length < 6) return 0;
  const i = end ? p.length - 2 : 0, j = end ? p.length - 4 : 2;
  return hypot(p[j]! - p[i]!, p[j + 1]! - p[i + 1]!);
}
/** Intersection of polyline p with segment ab: arc length on p, position along ab. */
function segHit(p: number[], ax: number, az: number, bx: number, bz: number): { s: number; u: number } | null {
  const dx = bx - ax, dz = bz - az, len = hypot(dx, dz); let acc = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const px = p[i]!, pz = p[i + 1]!, ex = p[i + 2]! - px, ez = p[i + 3]! - pz, l = hypot(ex, ez), den = ex * dz - ez * dx;
    if (Math.abs(den) > 1e-9) {
      const t = ((ax - px) * dz - (az - pz) * dx) / den, u = ((ax - px) * ez - (az - pz) * ex) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { s: acc + t * l, u: u * len };
    }
    acc += l;
  }
  return null;
}
function cutLine(p: number[], s0: number, s1: number): number[] {
  const a = along(p, s0), out = [a[0], a[1]]; let acc = 0;
  for (let i = 2; i < p.length; i += 2) { acc += hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); if (acc > s0 + 0.05 && acc < s1 - 0.05) out.push(p[i]!, p[i + 1]!); }
  const b = along(p, s1); out.push(b[0], b[1]);
  return out;
}
/** Parallel curve, `o` metres to the right. */
function shift(p: number[], o: number): number[] {
  const n = p.length / 2, out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 2]! - p[a * 2]!, dz = p[b * 2 + 1]! - p[a * 2 + 1]!, l = hypot(dx, dz) || 1;
    out.push(p[i * 2]! - (dz / l) * o, p[i * 2 + 1]! + (dx / l) * o);
  }
  return out;
}
/** Which way a line runs at its point `i`. */
function headAt(p: number[], i: number): [number, number] { const n = p.length / 2, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 2]! - p[a * 2]!, dz = p[b * 2 + 1]! - p[a * 2 + 1]!, l = hypot(dx, dz) || 1; return [dx / l, dz / l]; }
/** The line with every point moved to the right by its own amount. */
function aside(p: number[], by: number[]): number[] { const out: number[] = []; for (let i = 0; i < p.length / 2; i++) { const [tx, tz] = headAt(p, i); out.push(p[i * 2]! - tz * by[i]!, p[i * 2 + 1]! + tx * by[i]!); } return out; }
/** The same without the loops and kinks an offset curve gets on the inside of a bend. */
function parallel(mid: number[], o: number): number[] {
  const q = shift(mid, o), n = q.length / 2, out = [q[0]!, q[1]!];
  for (let i = 1; i < n; i++) {
    const bx = mid[i * 2]! - mid[i * 2 - 2]!, bz = mid[i * 2 + 1]! - mid[i * 2 - 1]!, k = out.length, x = q[i * 2]!, z = q[i * 2 + 1]!, d = (x - out[k - 2]!) * bx + (z - out[k - 1]!) * bz;
    if (d > 0.25 * (bx * bx + bz * bz) || (i === n - 1 && d > 0)) out.push(x, z);
  }
  return out.length < 4 ? q : relax(resample(out, 1.5), Math.abs(o) > 3 ? 8 : 4);
}
/** Lane `idx` (0 = at the right kerb, -1 = cycle path) of n lanes in a strip of varying width. */
function inStrip(mid: number[], strip: [number, number][], n: number, idx: number, /** where the cycle lane is painted, NaN = nowhere */ own: number): number[] {
  const m = mid.length / 2, out: number[] = [];
  for (let i = 0; i < m; i++) {
    const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1), dx = mid[b * 2]! - mid[a * 2]!, dz = mid[b * 2 + 1]! - mid[a * 2 + 1]!, l = hypot(dx, dz) || 1;
    const [lo0, hi0] = strip[i]!, at = own ? Math.min(hi0 - 0.5, Math.max(lo0 + 0.5, own)) : hi0 - 0.65, lo = own < 0 ? Math.max(lo0, at + BIKE_W / 2) : lo0, hi = own < 0 ? hi0 : own ? at - BIKE_W / 2 : hi0 - 1.2, o = idx < 0 ? at : hi - ((idx + 0.5) * (hi - lo)) / n;
    out.push(mid[i * 2]! - (dz / l) * o, mid[i * 2 + 1]! + (dx / l) * o);
  }
  return relax(resample(out, 1.5), 6);
}
function flipLine(p: number[]): number[] {
  for (let i = 0, j = p.length - 2; i < j; i += 2, j -= 2) { const x = p[i]!, z = p[i + 1]!; p[i] = p[j]!; p[i + 1] = p[j + 1]!; p[j] = x; p[j + 1] = z; }
  return p;
}
function heights(e: RoadEdge, mid: number[]): number[] {
  const cum = [0]; for (let i = 2; i < e.pts.length; i += 2) cum.push(cum[cum.length - 1]! + hypot(e.pts[i]! - e.pts[i - 2]!, e.pts[i + 1]! - e.pts[i - 1]!));
  const y: number[] = [];
  for (let i = 0; i < mid.length; i += 2) {
    const s = project(e.pts, mid[i]!, mid[i + 1]!)[1]; let k = 0; while (k < cum.length - 2 && cum[k + 1]! < s) k++;
    const t = clamp((s - cum[k]!) / Math.max(1e-6, cum[k + 1]! - cum[k]!), 0, 1); y.push(e.elev![k]! + (e.elev![k + 1]! - e.elev![k]!) * t);
  }
  // no kinks in the ride
  for (let q = 0; q < 6; q++) { const s = y.slice(); for (let i = 1; i < y.length - 1; i++) y[i] = s[i]! * 0.5 + (s[i - 1]! + s[i + 1]!) * 0.25; }
  return y;
}
const endY = (el: Elem, atEnd: boolean): number => (el.y ? el.y[atEnd ? el.y.length - 1 : 0]! : 0);
const slope = (y: number[], mid: number[]): number => Math.abs(y[0]! - y[y.length - 1]!) / Math.max(1, polyLength(mid));
const sampleY = (y: number[], t: number): number => { const f = t * (y.length - 1), i = Math.min(y.length - 2, Math.floor(f)); return y.length < 2 ? y[0]! : y[i]! + (y[i + 1]! - y[i]!) * (f - i); };
/** Speed limit along a sampled path: comfortable lateral acceleration in bends, reached by gentle braking beforehand. */
function bendLimits(p: number[], limit: number, floor: number, win: number): number[] {
  const n = p.length / 2, v = new Array<number>(n).fill(limit), K = Math.max(1, Math.round(win / Math.max(0.2, polyLength(p) / Math.max(1, n - 1))));
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - K), b = Math.min(n - 1, i + K); if (a === i || b === i) continue;
    const ux = p[i * 2]! - p[a * 2]!, uz = p[i * 2 + 1]! - p[a * 2 + 1]!, wx = p[b * 2]! - p[i * 2]!, wz = p[b * 2 + 1]! - p[i * 2 + 1]!;
    const ang = Math.abs(Math.atan2(ux * wz - uz * wx, ux * wx + uz * wz)), arc = (hypot(ux, uz) + hypot(wx, wz)) / 2, k = ang / Math.max(0.2, arc);
    if (k > 0.002) v[i] = Math.min(limit, Math.max(floor, Math.sqrt((limit > 14 ? 2.2 : 2.7) / k)));
  }
  const ds = polyLength(p) / Math.max(1, n - 1);
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * 1.6 * ds));
  return v;
}
