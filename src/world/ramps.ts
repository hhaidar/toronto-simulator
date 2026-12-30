/**
 * Elevated roads. What is level with the expressway is one big deck (ground.ts); what leaves it, ramps and the Lake Shore
 * flyover, is only known as centrelines with heights. Here they become ribbons with parapets, on walls while they are low
 * and open underneath above that (expressway.ts puts the columns), and all of them get their lane markings.
 */
import { bedAt } from '../shared/rail.ts';
import type { RoadEdge, StreetsFile } from '../shared/city-types.ts';
import { alongValley, spanned, VALLEY, valleyAt } from '../shared/valley.ts';
import { flareReach, flares, slim, spread } from '../shared/flare.ts';
import { buildParkway } from './parkway.ts';

/** Thickness of a deck, height from which a ramp stands on columns, height of a parapet and of the road where it begins; what a parapet takes on either side of the lanes. */
const THICK = 1.7, OPEN = 4.2, PARAPET = 0.95, LOW = 0.35;
export const SIDE = 0.35;
/** The concrete barrier between the two directions of an expressway, metres: how high it is, and half as wide as its top (drawn by expressway.ts, felt in app/skyway.ts). */
export const BARRIER_HIGH = 0.86, BARRIER_TOP = 0.1;
/** Metres over which a ramp changes its width. */
const TAPER = 32;
/** From the middle of the expressway to the first lane of either direction (tools/data/streets-gardiner.ts). */
const MEDIAN = 0.9;
/** A line moved to the right of its own direction, corners kept. */
function shifted(p: readonly number[], d: number): number[] { const out: number[] = [], n = p.length / 2; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 2]! - p[a * 2]!, dz = p[b * 2 + 1]! - p[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1; out.push(p[i * 2]! - (dz / l) * d, p[i * 2 + 1]! + (dx / l) * d); } return out; }
export interface Ribbon { id: number; n: number; x: number[]; z: number[]; y: number[]; /** towards the right-hand side */ nx: number[]; nz: number[]; len: number[]; /** to the outer face of the parapet, to the edge of the lanes */ half: number; way: number; lanes: number; name: string; /** a railway or a trail: no rail beside it, except on a bridge */ open: boolean }
type P5 = [x: number, y: number, z: number, u: number, v: number];

export interface RampSink {
  /** A quad that faces (nx, ny, nz); `ray`: ray-traced light sees it too. What it is: the road, an outer face, one below which the girders lie back, inside and top of a parapet, the underside. For upright ones u = metres along, v = height above the road. */
  quad(what: 'road' | 'wall' | 'girt' | 'inner' | 'coping' | 'under', a: P5, b: P5, c: P5, d: P5, nx: number, ny: number, nz: number, ray: boolean): void;
  /** A painted line: 0 white, 1 yellow; `rise` = metres up per metre along. */
  line(x: number, y: number, z: number, dx: number, dz: number, len: number, colour: number, rise: number, dash: boolean, phase: number): void;
}

/** Stretches 0..1 of a line `len` metres long where `hit` is false, looked at every half metre. */
export function clear(len: number, hit: (t: number) => boolean): [number, number][] {
  const n = Math.max(1, Math.ceil(len / 0.5)), out: [number, number][] = []; let from = -1;
  for (let i = 0; i < n; i++) { const h = hit((i + 0.5) / n); if (!h && from < 0) from = i; if (from >= 0 && (h || i === n - 1)) { out.push([from / n, (h ? i : n) / n]); from = -1; } }
  return out;
}

/** Stretches 0..1 of a side of the pavement that have a kerb: none where a raised road goes on at the height of the street. Looked at 40 cm beyond the side, away from the pavement (outlines go round it the way src/world/ground.ts expects). */
export const kerbless = (e: Elevated, x0: number, z0: number, x1: number, z1: number): [number, number][] => { const L = Math.hypot(x1 - x0, z1 - z0) || 1, ox = (-(z1 - z0) / L) * 0.4, oz = ((x1 - x0) / L) * 0.4; return clear(L, (t) => e.road(x0 + (x1 - x0) * t + ox, z0 + (z1 - z0) * t + oz, 0, null, 0, 0.5)); };

/** Stretches 0..1 of a side of a bridge over the valley that have a wall: open where a ramp comes up to the street, and where the next piece of the bridge begins. */
export const walled = (e: Elevated, x0: number, z0: number, x1: number, z1: number): [number, number][] => { const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (-(z1 - z0) / L) * 0.3, nz = ((x1 - x0) / L) * 0.3; return clear(L, (t) => { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; return !(valleyAt(x + nx * 4.7, z + nz * 4.7) < -0.6) || (spanned(x + nx * 1.5, z + nz * 1.5) && spanned(x + nx * 3, z + nz * 3)) || spanned(x + nx * 4.7, z + nz * 4.7) || [2, 6, 12].some((k) => e.road(x + nx * k, z + nz * k, 0, null, 0, 0.5)); }).filter(([p, q]) => (q - p) * L > 0.3); };

const CELL = 16, ROW = 8, key = (i: number, j: number) => (i + 4096) * 8192 + j + 4096;

export class Elevated {
  readonly roads: Ribbon[] = []; /** What stands at their edges, and the wedges before noses, in the valley (tools/valley/guard.ts). */ readonly guards: readonly number[][]; readonly pads: readonly number[][];
  private readonly cells = new Map<number, [Ribbon, number][]>();
  /** Outlines of the level decks by height, sorted by the strips of land they cross: x0, z0, x1, z1. */ private readonly rows = new Map<number, Map<number, number[]>>();

  /** `ways`: railways and trails too, for whoever walks or drives there; nobody else has to do with them. */
  constructor(s: StreetsFile, ways = false) {
    this.guards = s.guards ?? []; this.pads = s.pads ?? [];
    for (const d of s.decks) if (d.kind === 'expressway') for (const r of [d.poly.outer, ...(d.poly.holes ?? [])]) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) for (let j = Math.floor(Math.min(r[k + 1]!, r[i + 1]!) / ROW); j <= Math.floor(Math.max(r[k + 1]!, r[i + 1]!) / ROW); j++) { let rows = this.rows.get(d.top); if (!rows) this.rows.set(d.top, (rows = new Map())); const l = rows.get(j); if (l) l.push(r[k]!, r[k + 1]!, r[i]!, r[i + 1]!); else rows.set(j, [r[k]!, r[k + 1]!, r[i]!, r[i + 1]!]); }
    // where a ramp gains or loses a lane it widens over some way: half its width at either end, seen from its own
    const ends = (e: RoadEdge, ni: number): number => { const l = s.nodes[ni]?.edges ?? [], f = l.length === 2 ? s.edges[l[0] === s.edges.indexOf(e) ? l[1]! : l[0]!] : undefined; return f?.elev && f !== e && f.cls === e.cls ? ((f.width + e.width) / 4 + SIDE) / (e.width / 2 + SIDE) : 1; };
    const met = (n: number): RoadEdge[] => (s.nodes[n]?.edges ?? []).map((k) => s.edges[k]!);
    for (const e of s.edges) if (e.elev && e.pts.length >= 4) { if (alongValley(e.pts)) { const f = flares(e, met), k = (m: number): number => 1 + m / (e.width + 2 * SIDE); this.add(e, k(f[0]), k(f[1]), f, false, (L) => spread(e, met, L)); } else this.add(e, ends(e, e.a), ends(e, e.b)); }
    if (ways) for (const t of s.tracks ?? []) this.add({ pts: t.pts, elev: t.elev, width: 2 * t.half, fwd: 1, back: 0, name: '' } as unknown as RoadEdge, 1, 1, [0, 0], true);
  }
  private add(e: RoadEdge, wa: number, wb: number, flare: [number, number] | null = null, open = false, spreads: ((L: number) => (s: number) => [number, number]) | null = null): void {
    const vale = alongValley(e.pts), pts = e.pts.slice(), y = e.elev!.slice(); let L = 0; for (let i = 2; i < pts.length; i += 2) L += Math.hypot(pts[i]! - pts[i - 2]!, pts[i + 1]! - pts[i - 1]!); const far = flare ? flareReach(flare, L) : Math.min(TAPER, L * 0.45), near = Math.abs(wa - 1) > 0.01, late = Math.abs(wb - 1) > 0.01;
    for (const at of [...(near ? [0.25, 0.5, 0.75, 1].map((f) => far * f) : []), ...(late ? [1, 0.75, 0.5, 0.25].map((f) => L - far * f) : [])]) { let run = 0; for (let i = 2; i < pts.length; i += 2) { const l = Math.hypot(pts[i]! - pts[i - 2]!, pts[i + 1]! - pts[i - 1]!); if (at < run + l - 0.3) { if (at > run + 0.3) { const t = (at - run) / l, k = i / 2; y.splice(k, 0, y[k - 1]! + (y[k]! - y[k - 1]!) * t); pts.splice(i, 0, pts[i - 2]! + (pts[i]! - pts[i - 2]!) * t, pts[i - 1]! + (pts[i + 1]! - pts[i - 1]!) * t); } break; } run += l; } }
    // pieces that go on up there overlap a little: their ends are not cut at the same angle
    for (const k of [0, pts.length - 2]) { const i = k / 2, foot = Math.abs(y[i]!) < 0.3; if ((foot && !vale) || pts.length < 4) continue; const j = k ? k - 2 : 2, dx = pts[k]! - pts[j]!, dz = pts[k + 1]! - pts[j + 1]!, l = Math.hypot(dx, dz) || 1; const on = vale ? 1.6 : 0.35; if (foot) y[i]! -= 0.05; /* (a tongue below the asphalt of the street, so that no crack is left before it) */ else if (vale) y[i]! += ((y[i]! - y[j / 2]!) / l) * on; pts[k]! += (dx / l) * on; pts[k + 1]! += (dz / l) * on; }
    // the two directions of the expressway meet in the middle, where the barrier stands: no gap and no parapets between them
    const wide = /Gardiner/.test(e.name) && !vale ? (MEDIAN - SIDE) / 2 : 0; if (wide) pts.splice(0, pts.length, ...shifted(pts, -wide));
    const n = pts.length / 2, r: Ribbon = { id: this.roads.length, n, x: [], z: [], y, nx: [], nz: [], len: [], half: e.width / 2 + SIDE + wide, way: e.width / 2, lanes: Math.max(1, e.fwd + e.back), name: e.name, open }; for (let i = 0; i < n; i++) { r.x.push(pts[i * 2]!); r.z.push(pts[i * 2 + 1]!); }
    for (let i = 0; i + 1 < n; i++) r.len.push(Math.hypot(r.x[i + 1]! - r.x[i]!, r.z[i + 1]! - r.z[i]!) || 1e-3);
    const dir = (i: number) => [(r.x[i + 1]! - r.x[i]!) / r.len[i]!, (r.z[i + 1]! - r.z[i]!) / r.len[i]!];
    for (let i = 0; i < n; i++) { const [ax, az] = dir(Math.max(0, i - 1)), [bx, bz] = dir(Math.min(n - 2, i)), k = 1 / Math.max(0.5, 1 + ax! * bx! + az! * bz!); r.nx.push(-(az! + bz!) * k); r.nz.push((ax! + bx!) * k); }
    if (flare && spreads) { // there the inner edge goes straight on, a lane comes and goes on the outer side
      const by = spreads(L); let run = 0; for (let i = 0; i < n; i++) { const [left, right] = by(run), less = slim(e, r.x[i]!), k = 1 + (left + right - less) / (e.width + 2 * SIDE), nx = r.nx[i]!, nz = r.nz[i]!, o = (right - less - left) / 2; r.x[i]! += nx * o; r.z[i]! += nz * o; r.nx[i]! *= k; r.nz[i]! *= k; run += r.len[i] ?? 0; }
    } else if (near || late) { let run = 0; for (let i = 0; i < n; i++) { const a = 1 - Math.min(1, run / far), b = 1 - Math.min(1, (L - run) / far), k = 1 + (wa - 1) * a * a * (3 - 2 * a) + (wb - 1) * b * b * (3 - 2 * b); r.nx[i]! *= k; r.nz[i]! *= k; run += r.len[i] ?? 0; } }
    for (let i = 0; i + 1 < n; i++) { const w = r.half + 1; for (let a = Math.floor((Math.min(r.x[i]!, r.x[i + 1]!) - w) / CELL); a <= (Math.max(r.x[i]!, r.x[i + 1]!) + w) / CELL; a++) for (let b = Math.floor((Math.min(r.z[i]!, r.z[i + 1]!) - w) / CELL); b <= (Math.max(r.z[i]!, r.z[i + 1]!) + w) / CELL; b++) { const k = key(a, b), l = this.cells.get(k); if (l) l.push([r, i]); else this.cells.set(k, [[r, i]]); } }
    this.roads.push(r);
  }

  /** Outlines, counter-clockwise from above, of the stretches that stop somebody on foot: from where the road is higher than a step to where its underside is `head` metres up. */
  low(head = 2.2): number[][] {
    const out: number[][] = [];
    for (const r of this.roads) {
      let right: number[] = [], left: number[] = []; const end = (): void => { if (right.length > 2) out.push([...right, ...left]); right = []; left = []; };
      for (let i = 0; i + 1 < r.n; i++) { const k = Math.max(1, Math.ceil(r.len[i]! / 2)); for (let j = 0; j <= (i + 2 < r.n ? k - 1 : k); j++) { const t = j / k, at = (l: number[]): number => l[i]! + (l[i + 1]! - l[i]!) * t, y = at(r.y); if (y < 0.3 || y - THICK > head) { end(); continue; } const x = at(r.x), z = at(r.z), nx = at(r.nx) * r.half, nz = at(r.nz) * r.half; right.push(x + nx, z + nz); left.unshift(x - nx, z - nz); } }
      end();
    }
    return out;
  }

  /** Every stretch of a road that comes near this point: its road and the number of its first corner. */
  each(x: number, z: number, f: (r: Ribbon, i: number) => void): void { for (const [r, i] of this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) f(r, i); }
  /** Height of the level deck at this point between two heights, NaN if there is none. */
  level(x: number, z: number, lo: number, hi: number): number { for (const top of this.rows.keys()) if (top > lo && top < hi && this.deck(x, z, top)) return top; return NaN; }
  /** Is there a level deck above or below this point, at height y or up to dy from it? */
  deck(x: number, z: number, y: number, dy = 0.05): boolean {
    for (const [top, rows] of this.rows) { if (Math.abs(top - y) > dy) continue; const l = rows.get(Math.floor(z / ROW)); let c = false; if (l) for (let i = 0; i < l.length; i += 4) if (l[i + 3]! > z !== l[i + 1]! > z && x < ((l[i]! - l[i + 2]!) * (z - l[i + 3]!)) / (l[i + 1]! - l[i + 3]!) + l[i + 2]!) c = !c; if (c) return true; }
    return false;
  }
  /** Does another elevated road pass here at about this height? `major`: only one that goes before `self` when lines are painted; `ramps`: only where it has a road of its own, not where it runs on the level deck. */
  road(x: number, z: number, y: number, self: Ribbon | null, inset: number, dy = 0.8, major = false, ramps = false): boolean { return !!this.other(x, z, y, self, inset, dy, major, ramps); }
  /** The other road whose pavement lies there at about that height, and which piece of it. */
  meets(x: number, z: number, y: number, self: Ribbon | null, dy: number): { r: Ribbon; i: number } | null { const r = this.other(x, z, y, self, 0, dy); if (!r) return null; let best = 0, d = Infinity; this.each(x, z, (q, i) => { if (q !== r) return; const e = Math.hypot((r.x[i]! + r.x[i + 1]!) / 2 - x, (r.z[i]! + r.z[i + 1]!) / 2 - z); if (e < d) { d = e; best = i; } }); return { r, i: best }; }
  private other(x: number, z: number, y: number, self: Ribbon | null, inset: number, dy = 0.8, major = false, ramps = false): Ribbon | null {
    for (const [r, i] of this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      if (r === self || (major && self && (r.lanes < self.lanes || (r.lanes === self.lanes && r.id > self.id)))) continue;
      const ax = r.x[i]!, az = r.z[i]!, dx = r.x[i + 1]! - ax, dz = r.z[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (r.len[i]! * r.len[i]!)));
      const cx = ax + dx * t, cz = az + dz * t, h = r.y[i]! + (r.y[i + 1]! - r.y[i]!) * t; if (Math.hypot(cx - x, cz - z) < r.half - inset && Math.abs(h - y) < dy && !(ramps && this.deck(cx, cz, h))) return r;
    }
    return null;
  }

  /** Builds everything that is not part of the level deck, and the lines on all roads. Returns outlines nobody can walk through. */
  build(out: RampSink): number[][] {
    if (VALLEY) return buildParkway(this, out);
    const solid: number[][] = [];
    for (const r of this.roads) {
      const h = r.half, at = (i: number, t: number, o: number, y: number, u: number, v: number): P5 => [r.x[i]! + r.nx[i]! * o + (r.x[i + 1]! + r.nx[i + 1]! * o - r.x[i]! - r.nx[i]! * o) * t, y, r.z[i]! + r.nz[i]! * o + (r.z[i + 1]! + r.nz[i + 1]! * o - r.z[i]! - r.nz[i]! * o) * t, u, v];
      const high = (i: number, t: number) => r.y[i]! + (r.y[i + 1]! - r.y[i]!) * t; let run = 0, from = -1, before: { low: boolean; open: boolean } | null = null;
      for (let i = 0; i + 1 < r.n; i++) {
        const L = r.len[i]!, ex = 0.6 / L, dx = (r.x[i + 1]! - r.x[i]!) / L, dz = (r.z[i + 1]! - r.z[i]!) / L, mid = high(i, 0.5), open = mid >= OPEN, low = Math.abs(mid) < LOW, own = Math.max(Math.abs(r.y[i]!), Math.abs(r.y[i + 1]!)) < 0.02 ? [] : clear(L, (t) => { const [x, y, z] = at(i, t, 0, high(i, t), 0, 0); return this.deck(x - dx * ex * L, z - dz * ex * L, y) && this.deck(x + dx * ex * L, z + dz * ex * L, y); });
        for (const [a, b] of own) {
          const ya = high(i, a), yb = high(i, b), ua = run + a * L, ub = run + b * L, foot = mid < 0 ? bedAt(r.x[i]!) - 0.1 : 0, la = open ? ya - THICK : foot, lb = open ? yb - THICK : foot, /* (in the cut it stands on the bed of the tracks) */ flat = (t: number, o: number, y: number) => { const p = at(i, t, o, y, 0, 0); p[3] = p[0]; p[4] = p[2]; return p; };
          out.quad('road', flat(a, -h, ya), flat(b, -h, yb), flat(b, h, yb), flat(a, h, ya), 0, 1, 0, true);
          if (open) out.quad('under', flat(a, -h, la), flat(b, -h, lb), flat(b, h, lb), flat(a, h, la), 0, -1, 0, true);
          if (before && before.open !== open) { const s = open ? 1 : -1, top = ya - THICK; out.quad('wall', at(i, a, -h, 0, -h, -ya), at(i, a, h, 0, h, -ya), at(i, a, h, top, h, top - ya), at(i, a, -h, top, -h, top - ya), dx * s, 0, dz * s, true); } // the wall the first span rests on
          for (const s of [-1, 1]) {
            const nx = -dz * s, nz = dx * s, side = (t0: number, t1: number, o: number, b0: number, b1: number, c0: number, c1: number, sign: number, ray: boolean, what: 'wall' | 'girt' | 'inner' = 'wall') => { const u0 = run + t0 * L, u1 = run + t1 * L; out.quad(what, at(i, t0, o, b0, u0, b0 - high(i, t0)), at(i, t1, o, b1, u1, b1 - high(i, t1)), at(i, t1, o, c1, u1, c1 - high(i, t1)), at(i, t0, o, c0, u0, c0 - high(i, t0)), nx * sign, 0, nz * sign, ray); };
            side(a, b, s * h, la, lb, ya, yb, 1, true, open ? 'girt' : 'wall');
            if (mid < 0) { // in the cut: a floor beside the road, up to the wall or to the other direction (one of the two lays it for both), instead of a trench down to the bed
              const reach = (t: number): number => { for (let o = 0.1; o < 14; o += 0.2) { const [x, , z] = at(i, t, s * (h + o), 0, 0, 0), q = this.other(x, z, high(i, t), r, 0, 2); if (q) return q.id > r.id ? o + 0.25 : 0; } return 1.4; }, ga = reach(a), gb = reach(b);
              if (ga + gb > 0) { const p = [flat(a, s * h, ya - 0.12), flat(b, s * h, yb - 0.12), flat(b, s * (h + gb), yb - 0.12), flat(a, s * (h + ga), ya - 0.12)] as const; out.quad('road', p[0], p[1], p[2], p[3], 0, 1, 0, true); }
            }
            if (low) continue;
            for (const [p, q] of clear((b - a) * L, (t) => { const k = a + (b - a) * t, [x, , z] = at(i, k, s * (h + 0.35), 0, 0, 0), y = high(i, k); return this.deck(x, z, y, 0.8) || this.road(x, z, y, r, 0.05, 0.8, false, true); })) {
              const t0 = a + (b - a) * p, t1 = a + (b - a) * q, y0 = high(i, t0), y1 = high(i, t1), c0 = y0 + PARAPET, c1 = y1 + PARAPET, u0 = run + t0 * L, u1 = run + t1 * L;
              side(t0, t1, s * h, y0, y1, c0, c1, 1, true); side(t0, t1, s * (h - 0.3), y0, y1, c0, c1, -1, false, 'inner');
              out.quad('coping', at(i, t0, s * h, c0, u0, 0.3), at(i, t1, s * h, c1, u1, 0.3), at(i, t1, s * (h - 0.3), c1, u1, 0), at(i, t0, s * (h - 0.3), c0, u0, 0), 0, 1, 0, false);
              const cap = (t: number, y: number, sign: number) => out.quad('inner', at(i, t, s * h, y, 0, 0), at(i, t, s * (h - 0.3), y, 0.3, 0), at(i, t, s * (h - 0.3), y + PARAPET, 0.3, PARAPET), at(i, t, s * h, y + PARAPET, 0, PARAPET), dx * sign, 0, dz * sign, false);
              if (t0 > 0.001 || !before || before.low) cap(t0, y0, -1); if (t1 < 0.999 || i + 2 === r.n || Math.abs(high(i + 1, 0.5)) < LOW) cap(t1, y1, 1);
            }
          }
          before = { low, open };
        }
        // outline of what stands on the ground
        const block = own.length > 0 && !low && !open && mid > 0; /* (in the cut nobody walks, and above it runs a street) */ if (block && from < 0) from = i;
        if (from >= 0 && (!block || i + 2 === r.n)) { const to = block ? i + 1 : i, ring: number[] = []; for (let k = from; k <= to; k++) ring.push(r.x[k]! + r.nx[k]! * h, r.z[k]! + r.nz[k]! * h); for (let k = to; k >= from; k--) ring.push(r.x[k]! - r.nx[k]! * h, r.z[k]! - r.nz[k]! * h); solid.push(ring); from = -1; }
        // lines: yellow on the left, white on the right, dashes between the lanes; none where another road joins
        if (mid > 0.1) { const w = r.way, e = Math.max(0.46, Math.min(0.75, w - 1.7)), rise = (r.y[i + 1]! - r.y[i]!) / L; for (let k = 0; k <= r.lanes; k++) {
          const edge = k === 0 || k === r.lanes, o = k === 0 ? -w + e : k === r.lanes ? w - e : -w + (k * 2 * w) / r.lanes;
          for (const [p, q] of clear(L, (t) => { const [x, , z] = at(i, t, o, 0, 0, 0), y = high(i, t); if (!this.deck(x, z, y)) { const [cx, , cz] = at(i, t, 0, 0, 0, 0); if (this.deck(cx, cz, y)) return true; } return this.road(x, z, y, r, SIDE + 0.35, 0.6, !edge); })) { const [x0, , z0] = at(i, p, o, 0, 0, 0), [x1, , z1] = at(i, q, o, 0, 0, 0), l = Math.hypot(x1 - x0, z1 - z0); if (l > 0.3) out.line(x0, high(i, p), z0, (x1 - x0) / l, (z1 - z0) / l, l, k === 0 ? 1 : 0, rise, !edge, run + p * L); }
        } }
        run += L;
      }
    }
    return solid;
  }
}
