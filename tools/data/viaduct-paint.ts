/**
 * Paint of the elevated roads and their ramps, laid out from the lanes that are driven on, so that a line can never lie where a car has its wheels.
 * Yellow on the left, white on the right, broken lines between lanes; short, wide strokes where a lane belongs to a ramp; nothing where two roadways are
 * still one. Lines carry their height: ramps are painted down to the street that they end at.
 */
import type { MarkingRec, RoadEdge, StreetsFile } from '../../src/shared/city-types.ts';
import { F, LANE, RULE, layoutOf } from '../../src/sim/lanes.ts';
import type { layRoads } from '../../src/sim/prebuilt.ts';
import { PointGrid, clamp, r2, r3 } from './streets-geom.ts';

type Net = ReturnType<typeof layRoads>['net'];
/** Metres between two looks at a line; lines beside a lane that ends or begins close up over this way (up there, on the ground), as the lanes do (src/sim/lanes.ts, trim). */
const STEP = 2, TAPER = 35, SHORT = 14;
/** Broken lines: painted and left out. Those beside a lane that leaves are twice as wide and denser. */
const DASH: readonly [number, number] = [3, 6], BRIEF: readonly [number, number] = [3, 3];
/** From the middle of the outermost lane of a ramp to its line. */
const EDGE = 1.85;

interface Way { e: RoadEdge; main: boolean; L: number; n: number; x: number[]; y: number[]; z: number[]; nx: number[]; nz: number[]; /** lateral places of the lanes and of the lines beside them, to the right of the middle */ lanes: number[]; lo: number; hi: number }
const isMain = (e: RoadEdge): boolean => /Gardiner/.test(e.name);

function wayOf(e: RoadEdge): Way {
  const cum = [0]; for (let i = 2; i < e.pts.length; i += 2) cum.push(cum.at(-1)! + Math.hypot(e.pts[i]! - e.pts[i - 2]!, e.pts[i + 1]! - e.pts[i - 1]!));
  const L = cum.at(-1)!, n = Math.max(2, Math.round(L / STEP)), w: Way = { e, main: isMain(e), L, n, x: [], y: [], z: [], nx: [], nz: [], lanes: layoutOf(e, false, false).fwd.slice().sort((a, b) => a - b), lo: 0, hi: 0 };
  for (let i = 0, k = 1; i <= n; i++) {
    const s = (L * i) / n; while (k < cum.length - 1 && cum[k]! < s) k++; const t = clamp((s - cum[k - 1]!) / (cum[k]! - cum[k - 1]! || 1), 0, 1);
    w.x.push(e.pts[k * 2 - 2]! + (e.pts[k * 2]! - e.pts[k * 2 - 2]!) * t); w.z.push(e.pts[k * 2 - 1]! + (e.pts[k * 2 + 1]! - e.pts[k * 2 - 1]!) * t); w.y.push(e.elev![k - 1]! + (e.elev![k]! - e.elev![k - 1]!) * t);
  }
  for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = w.x[b]! - w.x[a]!, dz = w.z[b]! - w.z[a]!, l = Math.hypot(dx, dz) || 1; w.nx.push(-dz / l); w.nz.push(dx / l); }
  w.lo = w.main ? -e.width / 2 : w.lanes[0]! - EDGE; w.hi = w.main ? e.width / 2 : w.lanes.at(-1)! + EDGE; return w;
}

export function paintHigh(s: StreetsFile, net: Net): { lines: number[][]; marks: MarkingRec[] } {
  const ways = new Map<number, Way>(); s.edges.forEach((e, i) => { if (e.elev && e.fwd && !e.back && e.pts.length >= 4) ways.set(i, wayOf(e)); });
  const lines: number[][] = [], marks: MarkingRec[] = [], bands = new PointGrid<{ w: Way; i: number }>(12), streets = new PointGrid<number>(12);
  for (const w of ways.values()) for (let i = 0; i <= w.n; i++) bands.add(w.x[i]!, w.z[i]!, { w, i });
  s.edges.forEach((e, i) => {
    if (ways.has(i) || e.cls === 'pedestrian') return;
    for (let k = 2; k < e.pts.length; k += 2) { const dx = e.pts[k]! - e.pts[k - 2]!, dz = e.pts[k + 1]! - e.pts[k - 1]!, l = Math.hypot(dx, dz); for (let d = 0; d <= l; d += 3) streets.add(e.pts[k - 2]! + (dx * d) / (l || 1), e.pts[k - 1]! + (dz * d) / (l || 1), e.width / 2 + 0.3); }
  });
  /** On the asphalt of a street that is crossed or joined. */
  const onStreet = (x: number, y: number, z: number): boolean => { if (Math.abs(y) > 0.25) return false; for (const q of streets.within(x, z, 14)) if (q.d < q.v) return true; return false; };
  /** Does this place belong to the lanes of another roadway that runs the same way? `side`: -1 for a line on the left of its lanes, 1 for one on the right. */
  const taken = (w: Way, i: number, o: number, side: -1 | 1, but: Way | null): Way | null => {
    const x = w.x[i]! + w.nx[i]! * o, z = w.z[i]! + w.nz[i]! * o;
    for (const q of bands.within(x, z, 11)) {
      const v = q.v.w, k = q.v.i;
      if (v === w || v === but || Math.abs(v.y[k]! - w.y[i]!) > 0.7 || v.nx[k]! * w.nx[i]! + v.nz[k]! * w.nz[i]! < 0.5 || Math.abs((x - v.x[k]!) * v.nz[k]! - (z - v.z[k]!) * v.nx[k]!) > STEP * 0.6) continue;
      const d = (x - v.x[k]!) * v.nx[k]! + (z - v.z[k]!) * v.nz[k]!; if (side > 0 ? d > v.lo - 0.3 && d < v.hi - 0.35 : d > v.lo + 0.35 && d < v.hi + 0.3) return v;
    }
    return null;
  };
  /** Writes one line from point to point, corners only where it bends. */
  const draw = (colour: 0 | 1, wide: number, dash: readonly [number, number] | null, p: [number, number, number][]): void => {
    if (p.length < 2) return; const keep = new Set([0, p.length - 1]), todo: [number, number][] = [[0, p.length - 1]];
    while (todo.length) {
      const [a, b] = todo.pop()!, [ax, ay, az] = p[a]!, dx = p[b]![0] - ax, dy = p[b]![1] - ay, dz = p[b]![2] - az, l2 = dx * dx + dz * dz || 1; let worst = 0.02, at = -1;
      for (let i = a + 1; i < b; i++) { const t = ((p[i]![0] - ax) * dx + (p[i]![2] - az) * dz) / l2, d = Math.max(Math.hypot(p[i]![0] - ax - dx * t, p[i]![2] - az - dz * t), Math.abs(p[i]![1] - ay - dy * t) * 1.5); if (d > worst) { worst = d; at = i; } }
      if (at > 0) { keep.add(at); todo.push([a, at], [at, b]); }
    }
    lines.push([colour, wide, dash?.[0] ?? 0, dash?.[1] ?? 0, ...[...keep].sort((a, b) => a - b).flatMap((i) => [r2(p[i]![0]), r3(p[i]![1]), r2(p[i]![2])])]);
  };
  /** Follows a line at lateral place `at(metres)` and paints the stretches that `show` allows. */
  const follow = (w: Way, from: number, to: number, at: (m: number) => number, colour: 0 | 1, wide: number, dash: readonly [number, number] | null, show: (i: number, o: number) => boolean): void => {
    let run: [number, number, number][] = [];
    for (let i = 0; i <= w.n; i++) {
      const m = (w.L * i) / w.n, o = at(m), x = w.x[i]! + w.nx[i]! * o, z = w.z[i]! + w.nz[i]! * o;
      if (m >= from - 0.01 && m <= to + 0.01 && !onStreet(x, w.y[i]!, z) && show(i, o)) { run.push([x, w.y[i]!, z]); continue; }
      draw(colour, wide, dash, run); run = [];
    }
    draw(colour, wide, dash, run);
  };
  const smooth = (t: number): number => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  for (const w of ways.values()) {
    const { e, L } = w, ends = [e.a, e.b].map((ni) => s.nodes[ni]!.edges.map((i) => ways.get(i)).filter((q): q is Way => !!q && q !== w)), all = [e.a, e.b].map((ni) => s.nodes[ni]!.edges.length);
    // the neighbour with another number of lanes: the lines of both meet halfway at the node
    const mate = [0, 1].map((k) => { const q = ends[k]![0]; return all[k] === 2 && q && q.e.cls === e.cls && q.e.fwd !== e.fwd && (k ? q.e.a === e.b : q.e.b === e.a) ? q : null; });
    const reach = [0, 1].map((k) => Math.min((k ? w.y[w.n]! : w.y[0]!) > 0.6 ? TAPER : SHORT, L * 0.45));
    const lat = (k: 0 | 1, q: Way, right: boolean): number => { const i = k ? w.n : 0, j = k ? 0 : q.n, o = right ? q.hi : q.lo; return (q.x[j]! + q.nx[j]! * o - w.x[i]!) * w.nx[i]! + (q.z[j]! + q.nz[j]! * o - w.z[i]!) * w.nz[i]!; };
    const border = (right: boolean) => { const own = right ? w.hi : w.lo, off = [0, 1].map((k) => (mate[k] ? (lat(k as 0 | 1, mate[k]!, right) - own) / 2 : 0)); return (m: number): number => own + off[0]! * (1 - smooth(m / (reach[0]! || 1))) + off[1]! * (1 - smooth((L - m) / (reach[1]! || 1))); };
    const but = (i: number): Way | null => (i * STEP < L / 2 ? mate[0]! : mate[1]!), left = border(false), right = border(true);
    follow(w, 0, L, (m) => left(m) + (w.main ? 0.02 : 0), 1, 0.15, null, (i, o) => !taken(w, i, o, -1, but(i)));
    // (where the expressway leaves its deck and goes down, the parapet stands closer: there the line keeps clear of it)
    const slim = (m: number): number => (w.main ? 0.1 - 0.25 * smooth((8.9 - w.y[Math.min(w.n, Math.round((m / L) * w.n))]!) / 1.5) : 0);
    follow(w, 0, L, (m) => right(m) + slim(m), 0, 0.15, null, (i, o) => !taken(w, i, o, 1, but(i)));
    if (w.main) follow(w, 0, L, (m) => right(m), 0, 0.2, BRIEF, (i, o) => { const v = taken(w, i, o, 1, but(i)); return !!v && !v.main; }); // here the lane of a ramp lies beside it
    // between the lanes. Which of them belong to a ramp or end: at the start those that nobody drives on before, at the end those that do not go on
    const next = ends[1]!.filter((q) => q.main && q.e.a === e.b)[0], last = ends[0]!.filter((q) => q.main && q.e.b === e.a)[0], n = w.lanes.length, before = w.main && last ? Math.min(n, last.lanes.length) : n, after = w.main && next ? Math.min(n, next.lanes.length) : n;
    for (let k = 1; k < n; k++) {
      const o = w.main ? w.lo + ((w.hi - w.lo) * k) / n : (w.lanes[k - 1]! + w.lanes[k]!) / 2, from = mate[0] && (w.main ? k >= before : true) ? reach[0]! : 0, to = L - (mate[1] && (w.main ? k >= after : true) ? reach[1]! : 0);
      const a = k >= before && before < n ? Math.min(to, L < 420 && k >= after && after < n ? to : 220) : from, b = k >= after && after < n ? Math.max(a, L - 280) : to, free = (i: number, q: number): boolean => w.main || !taken(w, i, q, 1, but(i));
      if (a > from) follow(w, from, a, () => o, 0, 0.2, BRIEF, free);
      if (b > a) follow(w, a, b, () => o, 0, 0.12, DASH, free);
      if (to > b) follow(w, b, to, () => o, 0, 0.2, BRIEF, free);
    }
    // arrows in lanes that only lead off the expressway
    if (after < n && ends[1]!.some((q) => !q.main && q.e.a === e.b)) for (let k = after; k < n; k++) for (const back of [40, 110, 180]) {
      if (back > L - 30) break; const i = Math.round(((L - back) / L) * w.n), o = w.lanes[k]!; marks.push({ t: 6, p: [r2(w.x[i]! + w.nx[i]! * o), r2(w.z[i]! + w.nz[i]! * o), r3(w.nz[i]!), r3(-w.nx[i]!)], y: r3(w.y[i]!) });
    }
  }
  // stop bars where a ramp ends at lights or has to stop
  for (let l = 0; l < net.n; l++) {
    if (net.kind[l] !== LANE || net.flag[l]! & (F.Bike | F.Rail) || !ways.has(net.edge[l]!) || (net.rule[l] !== RULE.Signal && net.rule[l] !== RULE.Stop)) continue;
    const b = net.p0[l]! + net.pn[l]! - 1, a = b - 1; if (a < net.p0[l]! || net.Y[b]! > 0.25) continue;
    const dx = net.X[b]! - net.X[a]!, dz = net.Z[b]! - net.Z[a]!, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, x = net.X[b]! + ux * 0.35, z = net.Z[b]! + uz * 0.35, h = 1.75; // across, then along the road
    marks.push({ t: 2, p: [x + uz * h, z - ux * h, x - uz * h, z + ux * h, x - uz * h + ux * 0.6, z + ux * h + uz * 0.6, x + uz * h + ux * 0.6, z - ux * h + uz * 0.6].map(r2) });
  }
  return { lines, marks };
}
