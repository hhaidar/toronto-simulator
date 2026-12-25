/** Lane layout of every street and the paint that goes with it. */
import type { MarkingRec } from '../../src/shared/city-types.ts';
import type { Crosswalk } from './streets-cross.ts';
import { ParkLaw, type RulesFile } from './rules.ts';
import rules from './rules.json' with { type: 'json' };
import { opposed, sameStreet, type GEdge, type Mouth, type Network } from './streets-graph.ts';
import { Field, lineLen, parallel, pointAt, resample, simplifyLine, slice, type Line } from './streets-geom.ts';

export const BIKE_W = 1.7, PARK_W = 2.3;

/**
 * Cross-section, kerb to kerb, as offsets from the centreline (+ = right of a→b):
 * left kerb | bike | parking | lanes b→a | yellow | lanes a→b | parking | bike | right kerb.
 */
export interface Layout { /** lane centres, a→b first (left to right), then b→a */ fwd: number[]; back: number[]; laneW: number; /** yellow line, if two-way */ mid: number | null; /** strips [inner, outer] */ bikeR?: [number, number]; bikeL?: [number, number]; parkR?: [number, number]; parkL?: [number, number]; /** inner limits of the driving lanes */ r: number; l: number }

const side = (e: GEdge, s: 'right' | 'left', key: string): string | undefined => {
  const real = e.rev ? (s === 'right' ? 'left' : 'right') : s;
  return e.tags[`${key}:${real}`] ?? e.tags[`${key}:both`] ?? e.tags[key];
};
const isBike = (v: string | undefined) => v === 'lane' || v === 'track' || v === 'opposite_lane' || v === 'opposite_track' || v === 'exclusive';

export const bikeSides = (e: GEdge): [boolean, boolean] => [isBike(side(e, 'right', 'cycleway')), !e.half && isBike(side(e, 'left', 'cycleway'))];

/** Tracks mapped as ways of their own count as part of the street where they run on its asphalt, and not at all elsewhere. */
export function ownTracks(net: Network, lines: Line[]): void {
  const f = Field.lines(lines);
  for (const e of net.edges) {
    const now = (['right', 'left'] as const).map((s) => side(e, s, 'cycleway')); if (e.elevated || !now.includes('separate')) continue;
    const L = lineLen(e.pts), t = { ...e.tags }; delete t.cycleway; delete t['cycleway:both'];
    now.forEach((v, i) => {
      if (v === 'separate') { let n = 0, on = 0; for (let s = Math.min(12, L / 2); s <= L - Math.min(12, L / 2) + 0.01; s += 4) { const p = pointAt(e.pts, s), d = f.ray(p.x, p.z, i ? p.dz : -p.dz, i ? -p.dx : p.dx, e.width / 2 + 3); n++; if (d < e.width / 2 - 0.3) on++; } v = on > n * 0.5 ? 'track' : 'no'; }
      const key = `cycleway:${(i === 0) === !e.rev ? 'right' : 'left'}`; if (v === undefined) delete t[key]; else t[key] = v;
    });
    e.tags = t;
  }
}

/** Fill in bike and parking flags from the tags, limited by what fits between the kerbs. */
export function furnish(net: Network): void {
  const law = new ParkLaw(net, rules as unknown as RulesFile);
  for (const e of net.edges) e.half = !e.back && !!e.name && net.edges.some((g) => g !== e && !g.back && !g.elevated && sameStreet(g.name, e.name) && opposed(g, e));
  for (const e of net.edges) {
    if (e.elevated || e.cls === 'pedestrian') continue;
    const [br, bl] = bikeSides(e), lanes = e.fwd + e.back;
    let spare = e.width - lanes * 3.0;
    let r = br, l = bl;
    if (r && l && spare < BIKE_W * 2) { if (spare < BIKE_W * 2 - 0.5) { if (spare >= BIKE_W - 0.4) l = false; else r = l = false; } }
    else if ((r || l) && spare < BIKE_W - 0.5) r = l = false;
    e.bike = r || l; spare -= (r ? BIKE_W : 0) + (l ? BIKE_W : 0);
    if (e.tram) continue; // outer lanes double as loading space there; lanes stay on the tracks
    const says = (s: 'right' | 'left'): boolean | undefined => { const by = law.share(e, s === 'right' ? 0 : 1); if (by.ban > 0.5) return false; if (by.may > 0.5) return true; const v = side(e, s, 'parking') ?? side(e, s, 'parking:lane'); return v === undefined ? undefined : /^(lane|parallel|yes|diagonal|half_on_kerb|on_street)$/.test(v); };
    // parking where the City's list or the map says so, never where the list forbids it at all hours; on lesser streets also where the kerbs leave room for it
    const small = e.cls === 'residential' || e.cls === 'tertiary', need = small ? PARK_W : e.cls === 'secondary' ? PARK_W + 1 : Infinity;
    spare = e.width - lanes * (small ? 2.75 : 3.0) - (r ? BIKE_W : 0) - (l ? BIKE_W : 0);
    const room = (want: boolean | undefined, taken: boolean) => want !== false && !taken && spare >= (want ? PARK_W : need);
    if (room(says('right'), r)) { e.parking[0] = true; spare -= PARK_W; }
    if (room(says('left'), l)) { e.parking[1] = true; spare -= PARK_W; }
    // still far too wide for its lanes: the map leaves out turning lanes (two-way streets grow on both sides)
    const step = e.back ? 2 : 1; for (let n = lanes; !small && n + step <= 6 && spare > step * 3.1; n += step) { e.fwd++; if (e.back) e.back++; spare -= step * 3; }
  }
}

/** No parking on a side where the kerb comes in: the cars would stand on the pavement. */
export function clearParking(net: Network, road: Field): number {
  let n = 0;
  net.edges.forEach((e, ei) => {
    if (e.elevated) return;
    const L = lineLen(e.pts), [a, b] = net.mouths[ei]!, s0 = (a?.walk ?? 0) + 9, s1 = L - (b?.walk ?? 0) - 9;
    for (const i of [0, 1] as const) if (e.parking[i]) {
      let c = 0, off = 0; for (let s = s0; s <= s1; s += 1.5) { c++; const p = at(e.pts, s, (i ? -1 : 1) * (e.width / 2 - 0.45)); if (!road.inside(p.x, p.z)) off++; }
      if (c < 5 || off > c * 0.07) { e.parking[i] = false; n++; }
    }
  });
  return n;
}

export function layout(e: GEdge): Layout {
  const h = e.width / 2, [tr, tl] = bikeSides(e);
  const onlyOne = tr && tl && (e.width - (e.fwd + e.back) * 3.0 < BIKE_W * 2 - 0.5);
  const br = e.bike && tr, bl = e.bike && tl && !onlyOne;
  let r = h, l = -h; const o: Layout = { fwd: [], back: [], laneW: 0, mid: null, r: 0, l: 0 };
  if (br) { o.bikeR = [r - BIKE_W, r]; r -= BIKE_W; } if (bl) { o.bikeL = [l + BIKE_W, l]; l += BIKE_W; }
  if (e.parking[0]) { o.parkR = [r - PARK_W, r]; r -= PARK_W; } if (e.parking[1]) { o.parkL = [l + PARK_W, l]; l += PARK_W; }
  const n = Math.max(1, e.fwd + e.back), w = (r - l) / n; o.laneW = w; o.r = r; o.l = l;
  for (let i = 0; i < e.back; i++) o.back.push(l + (i + 0.5) * w);
  for (let i = 0; i < e.fwd; i++) o.fwd.push(l + (e.back + i + 0.5) * w);
  if (e.back && e.fwd) o.mid = l + e.back * w;
  return o;
}

/** Where the lane markings of an end begin, and where its stop bar lies: metres from the node along pts. */
export interface EndPaint { start: number; stop: number; zebra: boolean; arrives: boolean }
export function endPaint(net: Network, ei: number, end: 0 | 1): EndPaint {
  const e = net.edges[ei]!, m = net.mouths[ei]![end], ni = end ? e.b : e.a, k = net.kind[ni]!, n = net.nodes[ni]!;
  const arrives = end === 1 ? e.fwd > 0 : e.back > 0;
  if (!m || k === 'split' || k === 'bend' || k === 'end') return { start: m ? m.box : 0, stop: 0, zebra: false, arrives };
  const slant = Math.abs((m.R[0] - m.L[0]) * m.dx + (m.R[1] - m.L[1]) * m.dz) / 2;
  const zebra = n.signal, stop = m.walk + (zebra ? 2.7 : 2.4) + slant;
  return { start: stop + 0.35, stop, zebra, arrives };
}

const quad = (cx: number, cz: number, ax: number, az: number, bx: number, bz: number): number[] => {
  // corners cx ± a ± b, counter-clockwise from above (negative shoelace)
  const q = [cx - ax - bx, cz - az - bz, cx + ax - bx, cz + az - bz, cx + ax + bx, cz + az + bz, cx - ax + bx, cz - az + bz];
  let s = 0; for (let i = 0; i < 8; i += 2) { const j = (i + 2) % 8; s += q[i]! * q[j + 1]! - q[j]! * q[i + 1]!; }
  return s < 0 ? q : [q[0]!, q[1]!, q[6]!, q[7]!, q[4]!, q[5]!, q[2]!, q[3]!];
};

const MAJOR = new Set(['primary', 'secondary', 'tertiary']);

/** `inner` is the carriageway without its outermost strip: paint stays inside it. */
export function paint(net: Network, inner: Field, walks: Crosswalk[]): MarkingRec[] {
  const out: MarkingRec[] = [];
  /** The parts of a line that lie on asphalt, a hand's breadth clear of the kerb. */
  const onRoad = (p: Line, step: number, min: number): Line[] => {
    const q = resample(p, step), runs: Line[] = []; let run: Line = [], clean = true;
    for (let i = 0; i < q.length; i += 2) if (inner.inside(q[i]!, q[i + 1]!)) run.push(q[i]!, q[i + 1]!); else { clean = false; if (lineLen(run) > min) runs.push(simplifyLine(run, 0.02)); run = []; }
    if (clean) return [p]; if (lineLen(run) > min) runs.push(simplifyLine(run, 0.02)); return runs;
  };
  const line = (t: 0 | 1, p: Line, w?: number, dash?: [number, number]) => {
    if (p.length < 4 || lineLen(p) <= 0.8) return;
    for (const q of onRoad(p, 1, 3)) out.push({ t, p: q, ...(w ? { w } : {}), ...(dash ? { dash } : {}) });
  };
  /** A line across the street ends just short of both kerbs and of any island. */
  const across = (p: Line, w: number) => { for (const q of onRoad(p, 0.2, 1.2)) out.push({ t: 0, p: q, w }); };

  net.edges.forEach((e, ei) => {
    if (e.elevated || e.cls === 'pedestrian' || e.cls === 'service') return; // (records have no height: decks are painted by whoever draws them)
    const L = lineLen(e.pts), A = endPaint(net, ei, 0), B = endPaint(net, ei, 1), lay = layout(e), s0 = A.start, s1 = L - B.start;
    const major = MAJOR.has(e.cls), solid = 20;
    /** A line at a lateral offset between two distances. */
    const run = (off: number, a: number, b: number) => (b - a > 1 ? slice2(e.pts, off, a, b) : []);

    if (s1 - s0 > 4) {
      // centre line
      if (lay.mid !== null && (major || e.width >= 10)) line(1, run(lay.mid, s0, s1), 0.12);
      // lane lines: 3 m dash, 6 m gap; solid where drivers may no longer change lanes
      const lanes = (cs: number[], towardB: boolean, signal: boolean) => {
        for (let i = 1; i < cs.length; i++) {
          const off = (cs[i - 1]! + cs[i]!) / 2, q = signal && s1 - s0 > solid * 2.2 ? solid : 0;
          if (towardB) { line(0, run(off, s0, s1 - q), 0.1, [3, 6]); if (q) line(0, run(off, s1 - q, s1), 0.1); }
          else { line(0, run(off, s0 + q, s1), 0.1, [3, 6]); if (q) line(0, run(off, s0, s0 + q), 0.1); }
        }
      };
      lanes(lay.fwd, true, B.zebra); lanes(lay.back, false, A.zebra);
      // cycle lanes: a double line towards the traffic, bikes on the tarmac, green on the last metres before a junction
      for (const [strip, sd] of [[lay.bikeR, 1], [lay.bikeL, -1]] as const) if (strip) {
        const inner = strip[0], c = (strip[0] + strip[1]) / 2, along = sd > 0 || !e.back;
        line(0, run(inner, s0, s1), 0.15);
        for (let s = s0 + 14; s < s1 - 12; s += 55) { const p = at(e.pts, s, c); out.push({ t: 7, p: [p.x, p.z, along ? p.dx : -p.dx, along ? p.dz : -p.dz] }); }
        for (const [ep, base, dir] of [[A, s0, 1], [B, s1, -1]] as const) if (ep.zebra && s1 - s0 > 26) for (let k = 0; k < 5; k++) { const p = at(e.pts, base + dir * (1.2 + k * 2), c); out.push({ t: 3, p: quad(p.x, p.z, p.dx * 0.6, p.dz * 0.6, -p.dz * (BIKE_W / 2 - 0.18), p.dx * (BIKE_W / 2 - 0.18)) }); }
      }
      if (lay.parkR && major) line(0, run(lay.parkR[0], s0 + 6, s1 - 8), 0.1);
      if (lay.parkL && major) line(0, run(lay.parkL[0], s0 + 8, s1 - 6), 0.1);
      arrows(e, lay, s0, s1, A, B, out);
    }

    // stop bars across the arriving lanes
    for (const [ep, end] of [[A, 0], [B, 1]] as const) {
      const m = net.mouths[ei]![end]; if (!m || !ep.stop || !ep.arrives) continue;
      const n = net.nodes[end ? e.b : e.a]!;
      if (!n.signal && !yields(net, ei, end)) continue;
      const s = end ? L - ep.stop : ep.stop; if (s < 2 || s > L - 2) continue;
      const lo = end ? (lay.mid ?? lay.l) + 0.15 : lay.l + 0.1, hi = end ? lay.r - 0.1 : (lay.mid ?? lay.r) - 0.15;
      const p = at(e.pts, s, (lo + hi) / 2), ax = axis(m, p);
      out.push({ t: 2, p: quad(p.x, p.z, ax[0] * (hi - lo) / 2, ax[1] * (hi - lo) / 2, p.dx * 0.22, p.dz * 0.22) });
    }
  });
  // crosswalks: ladders at signals, two thin lines at stop signs
  for (const c of walks) { if (c.signal) ladder(c, inner, across, out); else if (c.sound) for (const o of [-1.4, 1.4]) across([c.L[0] + c.dx * o, c.L[1] + c.dz * o, c.R[0] + c.dx * o, c.R[1] + c.dz * o], 0.2); }
  return out.filter((m) => m.t < 4 || inner.inside(m.p[0]!, m.p[1]!));
}

/** At an unsignalled junction the smaller street stops; equals all stop. */
export function yields(net: Network, ei: number, end: 0 | 1): boolean {
  const e = net.edges[ei]!, ni = end ? e.b : e.a; if (net.kind[ni] !== 'cross') return false;
  const rank: Record<string, number> = { primary: 5, secondary: 4, tertiary: 3, residential: 2, service: 1, pedestrian: 0, motorway: 6 };
  const legs = net.nodes[ni]!.edges.filter((k) => !net.edges[k]!.elevated && net.edges[k]!.cls !== 'pedestrian');
  let top = 0; for (const k of legs) top = Math.max(top, rank[net.edges[k]!.cls]!);
  if (rank[e.cls]! < top) return true;
  if (top >= 4) return false;
  // same class everywhere: the stem of a T gives way, at a crossroads everybody does
  return legs.length >= 4 || !legs.some((k) => k !== ei && net.edges[k]!.name === e.name);
}

function axis(m: Mouth, p: { dx: number; dz: number }): [number, number] {
  let ax = m.R[0] - m.L[0], az = m.R[1] - m.L[1]; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
  if (Math.abs(ax * p.dx + az * p.dz) > 0.35) return [-p.dz, p.dx];
  return [ax, az];
}

/** Toronto's marked crosswalk: two transverse lines with broad bars between them, bars in line with the traffic. */
function ladder(m: Crosswalk, inner: Field, across: (p: Line, w: number) => void, out: MarkingRec[]): void {
  const ax = m.R[0] - m.L[0], az = m.R[1] - m.L[1], w = Math.hypot(ax, az), ux = ax / w, uz = az / w, half = 1.5;
  if (w < 3) return;
  for (const o of [-half, half]) across([m.L[0] + m.dx * o, m.L[1] + m.dz * o, m.R[0] + m.dx * o, m.R[1] + m.dz * o], 0.2);
  const n = Math.max(3, Math.round((w - 0.5) / 1.15)), step = w / n;
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) * step, x = m.L[0] + ux * s, z = m.L[1] + uz * s, bar = half - 0.12;
    // where a kerb cuts a corner off the crosswalk the bars get shorter
    let lo = 0, hi = 0; const on = (d: number) => inner.inside(x + ux * 0.2 + m.dx * d, z + uz * 0.2 + m.dz * d) && inner.inside(x - ux * 0.2 + m.dx * d, z - uz * 0.2 + m.dz * d);
    if (!on(0)) continue; while (hi < bar && on(hi + 0.1)) hi += 0.1; while (lo > -bar && on(lo - 0.1)) lo -= 0.1;
    hi = Math.min(hi, bar); lo = Math.max(lo, -bar); if (hi - lo < 1) continue; const c = (lo + hi) / 2, h = (hi - lo) / 2;
    out.push({ t: 2, p: quad(x + m.dx * c, z + m.dz * c, ux * 0.26, uz * 0.26, m.dx * h, m.dz * h) });
  }
}

function arrows(e: GEdge, lay: Layout, s0: number, s1: number, A: EndPaint, B: EndPaint, out: MarkingRec[]): void {
  const put = (cs: number[], turn: string | undefined, end: 0 | 1) => {
    if (!turn || s1 - s0 < 24) return;
    const t = turn.split('|'); if (t.length !== cs.length || !t.some((v) => /left|right/.test(v))) return;
    // lanes are listed left to right in the direction of travel
    const order = end ? cs : cs.slice().reverse();
    order.forEach((c, i) => {
      const v = t[i]!, code = /through/.test(v) || !v || v === 'none' ? 4 : /left/.test(v) ? 5 : /right/.test(v) ? 6 : 4;
      if (code === 4 && /left|right/.test(v)) return; // combined arrows are rarely painted here
      for (const d of s1 - s0 > 60 ? [7, 24] : [7]) { const p = at(e.pts, end ? s1 - d : s0 + d, c); out.push({ t: code as 4 | 5 | 6, p: [p.x, p.z, end ? p.dx : -p.dx, end ? p.dz : -p.dz] }); }
    });
  };
  if (B.zebra && e.fwd) put(lay.fwd, e.turn?.[0], 1);
  if (A.zebra && e.back) put(lay.back, e.turn?.[1], 0);
}

/** Point at distance s, moved sideways. */
export function at(p: Line, s: number, off: number): { x: number; z: number; dx: number; dz: number } { const q = pointAt(p, s); return { x: q.x - q.dz * off, z: q.z + q.dx * off, dx: q.dx, dz: q.dz }; }
/** Piece of the parallel line between two distances measured on the centreline. */
export function slice2(p: Line, off: number, a: number, b: number): Line { return parallel(slice(p, a, b), off); }

