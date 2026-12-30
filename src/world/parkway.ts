/**
 * The roads of the Don Valley sheet and the ground they run through. A road lies on the land there, in cuts and on banks, and only its bridges stand free: so it has a verge and a guide rail instead of walls and
 * parapets, and a concrete barrier between its two directions. The land itself comes from src/shared/valley.ts, piers and barrier from tools/valley/furnish.ts.
 */
import type { Column } from './spans.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { V_BOX, V_CELL, V_W, valley, valleyAt, valleyNow, valleyTris } from '../shared/valley.ts';
import { defineMaterial, M } from '../core/materials.ts';
import { Geo, m4 } from '../core/geo.ts';
import type { PropSpec } from '../models/props/kit.ts';
import { lowPole } from '../shared/masts.ts';
import type { Elevated, RampSink, Ribbon } from './ramps.ts';

/** Thickness of a bridge (the shader of the expressway counts on it), and how far a road stands above the land from where on it is one. */
const THICK = 1.7, FREE = 1.35;
const PARAPET = 0.95, /** below this somebody steps over the edge: neither rail nor parapet */ LOW = 0.35;
/** The two directions share their pavement when they are no farther apart. */
const MEDIAN = 4.6;

export const point = (r: Ribbon, i: number, t: number, o: number): [number, number] => [r.x[i]! + r.nx[i]! * o + (r.x[i + 1]! + r.nx[i + 1]! * o - r.x[i]! - r.nx[i]! * o) * t, r.z[i]! + r.nz[i]! * o + (r.z[i + 1]! + r.nz[i + 1]! * o - r.z[i]! - r.nz[i]! * o) * t];
export const height = (r: Ribbon, i: number, t: number): number => r.y[i]! + (r.y[i + 1]! - r.y[i]!) * t;
const flat = (r: Ribbon, i: number): boolean => Math.max(Math.abs(r.y[i]!), Math.abs(r.y[i + 1]!)) < 0.02;
/** A piece of road on a bridge: the land lies well below it from edge to edge. */
const isFree = (r: Ribbon, i: number): boolean => { const y = height(r, i, 0.5); return [-0.8, 0, 0.8].every((k) => { const [x, z] = point(r, i, 0.5, r.half * k); return y - valleyAt(x, z) > FREE; }); };
/** To the pavement of the other direction, which has the barrier between them; 0 where there is none so close. */
/** Two directions side by side whose heights differ by more, metres, share no median: each keeps its own edge. */ const UNEVEN = 1.1;
export function across(e: Elevated, r: Ribbon, i: number, t: number): number { for (let o = 0.15; o < MEDIAN; o += 0.3) { const [x, z] = point(r, i, t, -(r.half + o)), q = e.meets(x, z, height(r, i, t), r, 1.7); if (q) { const k = q.i, dx = q.r.x[k + 1]! - q.r.x[k]!, dz = q.r.z[k + 1]! - q.r.z[k]!, u = Math.max(0, Math.min(1, ((x - q.r.x[k]!) * dx + (z - q.r.z[k]!) * dz) / (dx * dx + dz * dz || 1))); if (Math.abs(height(q.r, k, u) - height(r, i, t)) > UNEVEN) return 0; const ex = r.x[i + 1]! - r.x[i]!, ez = r.z[i + 1]! - r.z[i]!; return dx * ex + dz * ez < 0 ? o : 0; } } return 0; }
/** What guards an edge (tools/valley/guard.ts lays it out): 0 a guide rail, 1 the parapet of a bridge, 2 only the kerb of the grass between the two directions, where that is about level with them. (x, z): the place, (nx, nz): away from the road. */
export function guardKind(e: Elevated, r: Ribbon, i: number, t: number, side: 1 | -1, x: number, z: number, nx: number, nz: number, y: number): 0 | 1 | 2 {
  if (y - valleyAt(x - nx * 1.2, z - nz * 1.2) > FREE && y - valleyAt(x + nx * 0.8, z + nz * 0.8) > FREE) return 1;
  if (side > 0 || !/Don Valley Parkway|Gardiner/.test(r.name)) return 0; const dx = r.x[i + 1]! - r.x[i]!, dz = r.z[i + 1]! - r.z[i]!;
  for (let o = 1; o < 34; o += 0.5) { const h = valleyAt(x + nx * o, z + nz * o), q = e.meets(x + nx * o, z + nz * o, y, r, 1.6); if (q) return /Don Valley Parkway|Gardiner/.test(q.r.name) && (q.r.x[q.i + 1]! - q.r.x[q.i]!) * dx + (q.r.z[q.i + 1]! - q.r.z[q.i]!) * dz < 0 && o > 2 ? 2 : 0; if (y - h > 1.3 || h - y > 2) return 0; } return 0;
}

export function buildParkway(e: Elevated, out: RampSink): number[][] {
  for (const r of e.roads) {
    let run = 0, was: boolean | null = null; const h = r.half;
    for (let i = 0; i + 1 < r.n; i++) {
      const L = r.len[i]!, dx = (r.x[i + 1]! - r.x[i]!) / L, dz = (r.z[i + 1]! - r.z[i]!) / L, u0 = run, u1 = run + L; run = u1; if (flat(r, i)) { was = null; continue; }
      const free = isFree(r, i), ya = r.y[i]!, yb = r.y[i + 1]!, at = (t: number, o: number, y: number, u: number, v: number): [number, number, number, number, number] => { const [x, z] = point(r, i, t, o); return [x, y, z, u, v]; }, lay = (t: number, o: number, y: number): [number, number, number, number, number] => { const [x, z] = point(r, i, t, o); return [x, y, z, x, z]; };
      out.quad('road', lay(0, -h, ya), lay(1, -h, yb), lay(1, h, yb), lay(0, h, ya), 0, 1, 0, true);
      if (free) out.quad('under', lay(0, -h, ya - THICK), lay(1, -h, yb - THICK), lay(1, h, yb - THICK), lay(0, h, ya - THICK), 0, -1, 0, true);
      if (was !== null && was !== free) { const k = free ? 1 : -1, foot = Math.min(...[-h, 0, h].map((o) => { const [x, z] = point(r, i, 0, o); return valleyAt(x + dx * k * 2, z + dz * k * 2); }), ya - THICK) - 1; out.quad('wall', at(0, -h, foot, -h, foot - ya), at(0, h, foot, h, foot - ya), at(0, h, ya - THICK, h, -THICK), at(0, -h, ya - THICK, -h, -THICK), dx * k, 0, dz * k, true); } was = free; // what the bridge rests on
      const gap = [across(e, r, i, 0.02), across(e, r, i, 0.98)] as const; if (gap[0] > 0 || gap[1] > 0) out.quad('road', lay(0, -h - gap[0] / 2 - 0.2, ya - 0.03), lay(1, -h - gap[1] / 2 - 0.2, yb - 0.03), lay(1, -h, yb - 0.03), lay(0, -h, ya - 0.03), 0, 1, 0, true); // half of the median each
      for (const s of [-1, 1] as const) {
        const nx = -dz * s, nz = dx * s, low = (t: number, y: number): number => { if (free) return y - THICK; const [x, z] = point(r, i, t, s * h); return Math.min(y - 0.3, valleyAt(x, z) + CURB_H - 0.3); };
        const side = (what: 'wall' | 'girt' | 'inner', t0: number, t1: number, o: number, b0: number, b1: number, c0: number, c1: number, sign: number, ray: boolean): void => { const y0 = height(r, i, t0), y1 = height(r, i, t1), v0 = u0 + t0 * L, v1 = u0 + t1 * L; out.quad(what, at(t0, o, b0, v0, b0 - y0), at(t1, o, b1, v1, b1 - y1), at(t1, o, c1, v1, c1 - y1), at(t0, o, c0, v0, c0 - y0), nx * sign, 0, nz * sign, ray); };
        side(free ? 'girt' : 'wall', 0, 1, s * h, low(0, ya), low(1, yb), ya, yb, 1, free);
      }
    }
  }
  for (const t of e.pads) { const p = [0, 3, 6].map((k): [number, number, number, number, number] => [t[k]!, t[k + 1]!, t[k + 2]!, t[k]!, t[k + 2]!]); out.quad('road', p[0]!, p[1]!, p[2]!, p[2]!, 0, 1, 0, true); } // the wedge before a nose
  for (const g of e.guards) {
    const l = new Lane(g); for (const [a, b, kind] of l.runs) { if (kind !== 1) continue;
      for (let k = a; k < b; k++) {
        const u0 = l.at[k]!, u1 = l.at[k + 1]!, [x0, z0] = l.off(k, 0), [x1, z1] = l.off(k + 1, 0), [a0, b0] = l.off(k, -0.3), [a1, b1] = l.off(k + 1, -0.3), y0 = l.y[k]!, y1 = l.y[k + 1]!, L = u1 - u0 || 1, nx = (z1 - z0) / L, nz = -(x1 - x0) / L, H = PARAPET;
        out.quad('wall', [x0, y0, z0, u0, 0], [x1, y1, z1, u1, 0], [x1, y1 + H, z1, u1, H], [x0, y0 + H, z0, u0, H], nx, 0, nz, true); out.quad('inner', [a0, y0, b0, u0, 0], [a1, y1, b1, u1, 0], [a1, y1 + H, b1, u1, H], [a0, y0 + H, b0, u0, H], -nx, 0, -nz, false);
        out.quad('coping', [x0, y0 + H, z0, u0, 0.3], [x1, y1 + H, z1, u1, 0.3], [a1, y1 + H, b1, u1, 0], [a0, y0 + H, b0, u0, 0], 0, 1, 0, false);
      }
      if (!l.round || b - a < l.n - 1) for (const [k, way] of [[a, -1], [b, 1]] as const) { const [x, z] = l.off(k, 0), [w, v] = l.off(k, -0.3), [dx, dz] = l.along(k), y = l.y[k]!; out.quad('inner', [x, y, z, 0, 0], [w, y, v, 0.3, 0], [w, y + PARAPET, v, 0.3, PARAPET], [x, y + PARAPET, z, 0, PARAPET], dx * way, 0, dz * way, false); }
    }
  }
  return [];
}

/** One line of guards, corner by corner; `off` counts away from the road. */
class Lane {
  readonly n: number; readonly x: number[] = []; readonly y: number[] = []; readonly z: number[] = []; readonly kind: number[] = []; /** metres from its beginning */ readonly at: number[] = [0]; readonly round: boolean; /** what its ends are: 1 the edge of the map, 2 a street */ readonly ends: readonly [number, number]; /** Another road lies close behind the rail: this end does not lean away. */ readonly straight: readonly [boolean, boolean];
  /** Stretches of one kind: first and last corner. */ readonly runs: [number, number, number][] = []; private readonly nx: number[] = []; private readonly nz: number[] = [];
  constructor(g: readonly number[]) {
    this.round = g[0] === 0; this.ends = [g[0]! & 3, (g[0]! >> 2) & 3]; this.straight = [!!(g[0]! & 16), !!(g[0]! & 32)]; for (let i = 1; i < g.length; i += 4) { this.x.push(g[i]!); this.y.push(g[i + 1]!); this.z.push(g[i + 2]!); this.kind.push(g[i + 3]!); } const n = (this.n = this.x.length), dir = (i: number): [number, number] => { const L = Math.hypot(this.x[i + 1]! - this.x[i]!, this.z[i + 1]! - this.z[i]!) || 1; return [(this.x[i + 1]! - this.x[i]!) / L, (this.z[i + 1]! - this.z[i]!) / L]; };
    for (let i = 1; i < n; i++) this.at.push(this.at[i - 1]! + Math.hypot(this.x[i]! - this.x[i - 1]!, this.z[i]! - this.z[i - 1]!));
    for (let i = 0; i < n; i++) { const [ax, az] = dir(i ? i - 1 : this.round ? n - 2 : 0), [bx, bz] = dir(i < n - 1 ? i : this.round ? 0 : n - 2), k = 1 / Math.max(0.5, 1 + ax * bx + az * bz); this.nx.push((az + bz) * k); this.nz.push(-(ax + bx) * k); }
    for (let i = 0; i + 1 < n; i++) { const l = this.runs.at(-1); if (l && l[2] === this.kind[i]) l[1] = i + 1; else this.runs.push([i, i + 1, this.kind[i]!]); }
  }
  off(i: number, o: number): [number, number] { return [this.x[i]! + this.nx[i]! * o, this.z[i]! + this.nz[i]! * o]; }
  along(i: number): [number, number] { return [-this.nz[i]!, this.nx[i]!]; }
  /** The place s metres from the beginning, o metres away from the road, and its height. */
  spot(s: number, o: number): [number, number, number] { const n = this.n, all = this.at[n - 1]!, q = this.round ? ((s % all) + all) % all : Math.max(0, Math.min(all, s)); let i = 0, j = n - 2; while (i < j) { const m = (i + j + 1) >> 1; if (this.at[m]! <= q) i = m; else j = m - 1; } const t = (q - this.at[i]!) / (this.at[i + 1]! - this.at[i]! || 1), [ax, az] = this.off(i, o), [bx, bz] = this.off(i + 1, o); return [ax + (bx - ax) * t, this.y[i]! + (this.y[i + 1]! - this.y[i]!) * t, az + (bz - az) * t]; }
}

/** Barrels before a nose, and the heads of the rails. */ export const YELLOW = defineMaterial('road.barrel', { color: [0.86, 0.6, 0.03], rough: 0.55 });
/** The band of the rails: galvanised long ago, by now a dull light grey that mirrors nothing. */ const RAIL = defineMaterial('road.rail', { color: [0.56, 0.57, 0.56], rough: 0.62, metal: 0.25 });
const POSTS = defineMaterial('road.post', { color: [0.2, 0.165, 0.13], rough: 0.95 }); let post: Geo | null = null, tip: Geo | null = null;
/** A post, x along the rail and +z towards the road: a block keeps the rail off it. */
const wood = (): Geo => (post ??= new Geo().use(POSTS).box(0, 0.12, 0, 0.15, 1.44, 0.2, 'y').box(0, 0.66, 0.15, 0.15, 0.34, 0.12, 'zZ'));
/** The head at the end of a rail, seen by whoever drives towards it (it looks to -z): yellow with black stripes. */
function head(): Geo { if (tip) return tip; const g = new Geo().use(RAIL).box(0, 0.66, 0.3, 0.16, 0.36, 0.6, '').use(YELLOW).box(0, 0.64, -0.03, 0.42, 0.62, 0.06, '').use(M.plasticBlack); for (let k = 0; k < 3; k++) { const y = 0.36 + k * 0.2; g.quad([0.2, y, -0.064], [-0.2, y + 0.12, -0.064], [-0.2, y + 0.21, -0.064], [0.2, y + 0.09, -0.064]); } return (tip = g); }
/** Guide rails beside the roads: a folded steel band on posts of dark wood, bolted to the parapet where a bridge begins, with a striped head where it ends at a street; the kerbs of the grass between the directions; and the piers below the bridges. `at` gives the part of the map that a place belongs to. */
export function parkwaySteel(s: StreetsFile, at: (x: number, z: number) => { x: number; z: number; geo: Geo }, columns: Column[]): void {
  const PROFILE = [[-0.05, 0.5], [0.03, 0.57], [-0.05, 0.66], [0.03, 0.75], [-0.05, 0.82]] as const, POST = 3.8, /** metres over which it swings behind a parapet's face, how far it runs along that, and over which it leans away from the road before a street */ SWING = 5, LAP = 1.5, AWAY = 9;
  for (const g of s.guards ?? []) { const l = new Lane(g);
    for (const [q, [a, b, kind]] of l.runs.entries()) {
      if (kind === 2) { for (let k = a; k < b; k++) { const c = at(l.x[k]!, l.z[k]!), m = c.geo.use(M.concrete), p = (i: number, o: number, y: number): [number, number, number] => { const [x, z] = l.off(i, o); return [x - c.x, l.y[i]! + y, z - c.z]; }; m.quad(p(k, -0.02, -0.05), p(k + 1, -0.02, -0.05), p(k + 1, 0.02, 0.15), p(k, 0.02, 0.15)).quad(p(k, 0.02, 0.15), p(k + 1, 0.02, 0.15), p(k + 1, 0.28, 0.16), p(k, 0.28, 0.16)).quad(p(k, 0.28, 0.16), p(k + 1, 0.28, 0.16), p(k + 1, 0.3, -0.35), p(k, 0.3, -0.35)); } continue; }
      if (kind !== 0) continue; const next = l.runs[q + 1] ?? (l.round ? l.runs[0]! : null), before = l.runs[q - 1] ?? (l.round ? l.runs.at(-1)! : null), wallA = before?.[2] === 1, wallB = next?.[2] === 1, headA = !before && l.ends[0] === 2, headB = !next && l.ends[1] === 2, s0 = l.at[a]! - (wallA ? LAP : 0), s1 = l.at[b]! + (wallB ? LAP : 0); if (s1 - s0 < 1) continue;
      const ease = (t: number): number => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); }, away = (v: number): number => -0.08 - (wallA ? 0.3 * ease(1 - (v - l.at[a]!) / SWING) : 0) - (wallB ? 0.3 * ease(1 - (l.at[b]! - v) / SWING) : 0) + (headA && !l.straight[0] ? 0.8 * ease(1 - (v - s0) / AWAY) : 0) + (headB && !l.straight[1] ? 0.8 * ease(1 - (s1 - v) / AWAY) : 0);
      const stops = [s0, s1]; for (let k = a; k <= b; k++) stops.push(l.at[k]!); for (const [on, from, way, far] of [[wallA, l.at[a]!, 1, SWING], [wallB, l.at[b]!, -1, SWING], [headA, s0, 1, AWAY], [headB, s1, -1, AWAY]] as const) if (on) for (let k = 1; k <= 4; k++) stops.push(from + (way * far * k) / 4); stops.sort((u, v) => u - v);
      const line = stops.filter((v, i) => v >= s0 && v <= s1 && (i === 0 || v - stops[i - 1]! > 0.02)), P = line.map((v) => l.spot(v, away(v))), dir = (i: number): [number, number] => { const u = P[Math.max(0, i - 1)]!, v = P[Math.min(P.length - 1, i + 1)]!, L = Math.hypot(v[0] - u[0], v[2] - u[2]) || 1; return [(v[2] - u[2]) / L, -(v[0] - u[0]) / L]; };
      for (let i = 0; i + 1 < P.length; i++) { const u = P[i]!, v = P[i + 1]!, n0 = dir(i), n1 = dir(i + 1), c = at((u[0] + v[0]) / 2, (u[2] + v[2]) / 2), m = c.geo.use(RAIL), p = (end: 0 | 1, o: number, y: number): [number, number, number] => { const w = end ? v : u, n = end ? n1 : n0; return [w[0] + n[0] * o - c.x, w[1] + y, w[2] + n[1] * o - c.z]; };
        for (let k = 0; k < 4; k++) { const [oa, ya] = PROFILE[k]!, [ob, yb] = PROFILE[k + 1]!; m.quad(p(0, oa, ya), p(1, oa, ya), p(1, ob, yb), p(0, ob, yb)); } m.quad(p(1, 0.05, 0.5), p(0, 0.05, 0.5), p(0, 0.05, 0.82), p(1, 0.05, 0.82)); }
      for (let v = Math.ceil((l.at[a]! + 0.4) / POST) * POST; v < l.at[b]! - 0.3; v += POST) { const [x, y, z] = l.spot(v, away(v) + 0.25), [bx, , bz] = l.spot(v + 0.1, away(v) + 0.25), c = at(x, z), yaw = Math.atan2(-(bz - z), bx - x); c.geo.append(wood(), m4.trs([x - c.x, y, z - c.z], yaw)); }
      for (const [on, v, way] of [[headA, s0, -1], [headB, s1, 1]] as const) if (on) { const [x, y, z] = l.spot(v, away(v)), [bx, , bz] = l.spot(v - way * 0.5, away(v - way * 0.5)), c = at(x, z); c.geo.append(head(), m4.trs([x - c.x, y, z - c.z], Math.atan2(-(x - bx), -(z - bz)))); }
    } }
  for (const [x, z, nx, nz, top, half, ...feet] of (s.supports ?? []) as [number, number, number, number, number, number, ...number[]][]) {
    const c = at(x, z), g = c.geo.use(M.concrete), q = (u: number, v: number, y: number): [number, number, number] => [x + nx * u - nz * v - c.x, y, z + nz * u + nx * v - c.z], ring = (u0: number, u1: number, w: number, y: number): [number, number, number][] => [q(u0, -w, y), q(u1, -w, y), q(u1, w, y), q(u0, w, y)];
    const block = (u0: number, u1: number, w: number, y0: number, y1: number): void => { const a = ring(u0, u1, w, y0), b = ring(u0, u1, w, y1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(a[j]!, a[i]!, b[i]!, b[j]!); } g.quad(a[0]!, a[1]!, a[2]!, a[3]!); };
    block(-half + 0.5, half - 0.5, 0.75, top - 1.2, top); for (let i = 0; i < feet.length; i += 2) { block(feet[i]! - 0.7, feet[i]! + 0.7, 0.7, feet[i + 1]!, top - 1.2); columns.push([x + nx * feet[i]!, z + nz * feet[i]!, 1]); }
  }
}

/** The masts that light the parkway: thirty metres of dark steel with a lantern like an open drum, so wide from its middle, standing on the grass. */
const MAST = 30, DRUM = 1.3; export const HIGH_LIGHT: PropSpec['lights'] = [{ pos: [0, MAST - 0.7, 0], color: [1, 0.88, 0.72], intensity: 620, range: 82, dir: [0, -1, 0], cone: 1.2, wide: true }];
/** The lower poles between Riverdale and the lake (src/shared/masts.ts). */
const POLE = 13.5; export const POLE_LIGHT: PropSpec['lights'] = [{ pos: [0, POLE - 0.3, 1.2], color: [1, 0.86, 0.68], intensity: 210, range: 44, dir: [0, -1, 0], cone: 1.15, wide: true }];
export function highMasts(s: StreetsFile, at: (x: number, z: number) => { x: number; z: number; geo: Geo }, columns: Column[]): void {
  for (const [x, y, z, yaw] of s.masts ?? []) {
    const c = at(x, z), u = x - c.x, w = z - c.z, g = c.geo; if (lowPole(z)) { // a dark pole with a flat box that reaches out over the lanes
      columns.push([x, z, 0.24]); const ax = Math.sin(yaw), az = Math.cos(yaw), box = (r0: number, r1: number, half: number, y0: number, y1: number): void => { const P = (r: number, k: number, h: number): [number, number, number] => [u + ax * r - az * k * half, y + h, w + az * r + ax * k * half], q = (h: number) => [P(r0, -1, h), P(r1, -1, h), P(r1, 1, h), P(r0, 1, h)] as const, a = q(y0), b = q(y1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(a[j]!, a[i]!, b[i]!, b[j]!); } g.quad(b[3], b[2], b[1], b[0]).quad(a[0], a[1], a[2], a[3]); };
      g.use(M.concrete).cylinder([u, y - 0.8, w], [u, y + 0.55, w], 0.3, 0.3, 12, 'top').use(M.steelDark).cylinder([u, y + 0.5, w], [u, y + POLE + 0.1, w], 0.13, 0.085, 10, 'top'); box(0, 0.75, 0.045, POLE - 0.16, POLE - 0.04); box(0.7, 1.62, 0.21, POLE - 0.24, POLE + 0.02); g.use(M.lampWarm); box(0.82, 1.5, 0.15, POLE - 0.262, POLE - 0.238); continue;
    }
    columns.push([x, z, 0.42]);
    g.use(M.concrete).cylinder([u, y - 0.8, w], [u, y + 0.35, w], 0.5, 0.5, 16, 'top').use(M.steelDark).cylinder([u, y + 0.3, w], [u, y + MAST, w], 0.32, 0.12, 12, false).cylinder([u, y + MAST - 0.5, w], [u, y + MAST + 0.12, w], 0.24, 0.2, 10, 'top');
    // an open drum, dark outside and in, held by four arms: the lamps hang inside it and are seen from below only
    const N = 22, on = (i: number, r: number, h: number): [number, number, number] => { const a = yaw + (i / N) * Math.PI * 2; return [u + Math.cos(a) * r, y + MAST + h, w + Math.sin(a) * r]; };
    for (let i = 0; i < N; i++) { const lo = -0.72, hi = 0.08; g.quad(on(i + 1, DRUM, lo), on(i, DRUM, lo), on(i, DRUM, hi), on(i + 1, DRUM, hi)).quad(on(i, DRUM - 0.05, lo), on(i + 1, DRUM - 0.05, lo), on(i + 1, DRUM - 0.05, hi), on(i, DRUM - 0.05, hi)).quad(on(i, DRUM - 0.05, hi), on(i + 1, DRUM - 0.05, hi), on(i + 1, DRUM, hi), on(i, DRUM, hi)).quad(on(i, DRUM, lo), on(i + 1, DRUM, lo), on(i + 1, DRUM - 0.05, lo), on(i, DRUM - 0.05, lo)); }
    for (let i = 0; i < 4; i++) { const a = yaw + (i / 4) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); g.cylinder([u + dx * 0.2, y + MAST - 0.12, w + dz * 0.2], [u + dx * (DRUM - 0.03), y + MAST - 0.12, w + dz * (DRUM - 0.03)], 0.045, 0.045, 5, false); }
    for (let i = 0; i < 8; i++) { const a = yaw + ((i + 0.5) / 8) * Math.PI * 2, px = u + Math.cos(a) * 0.86, pz = w + Math.sin(a) * 0.86; g.use(M.steelDark).cylinder([px, y + MAST - 0.5, pz], [px, y + MAST - 0.14, pz], 0.27, 0.12, 9, 'top').use(M.lampWarm).cylinder([px, y + MAST - 0.54, pz], [px, y + MAST - 0.5, pz], 0.25, 0.26, 9, 'bottom'); }
  }
}

/** The land of the valley as triangles: corners x, y, z, and how it rises to the east and to the south. */
export function valleyGround(corner: (x: number, y: number, z: number, u: number, v: number) => number, tri: (a: number, b: number, c: number, at: readonly number[]) => void): void {
  if (!valley) return; const seen = new Map<number, number>(), h = valley, X = (o: number) => V_BOX.minX + (o % V_W) * V_CELL, Z = (o: number) => V_BOX.minZ + Math.floor(o / V_W) * V_CELL, Y = (o: number): number => CURB_H + h[o]!,
    rise = (a: number, b: number, d: number) => ((h[b] ?? 0) - (h[a] ?? 0)) / d;
  const id = (o: number): number => { let i = seen.get(o); if (i === undefined) { const c = o % V_W, e = c < V_W - 1 ? o + 1 : o, w = c ? o - 1 : o, s = o + V_W < h.length ? o + V_W : o, n = o >= V_W ? o - V_W : o; i = corner(X(o), Y(o), Z(o), rise(w, e, 2 * V_CELL), rise(n, s, 2 * V_CELL)); seen.set(o, i); } return i; };
  const trim = valleyNow()?.trim, gone = new Set<number>(); let last = 0; for (const d of trim?.gone ?? []) gone.add((last += d));
  for (let t = 0; t < valleyTris.length; t += 3) { if (gone.has(t / 3)) continue; const a = valleyTris[t]!, b = valleyTris[t + 1]!, c = valleyTris[t + 2]!; tri(id(a), id(b), id(c), [X(a), Y(a), Z(a), X(b), Y(b), Z(b), X(c), Y(c), Z(c)]); }
  // beside and below the streets, what is left of those that would come up through the asphalt
  if (!trim) return; const p = trim.at.slice(), ids: number[] = [], near = (x: number, z: number): number => Math.min(V_W - 1, Math.max(0, Math.round((x - V_BOX.minX) / V_CELL))) + V_W * Math.max(0, Math.round((z - V_BOX.minZ) / V_CELL));
  for (let i = 3; i < p.length; i++) p[i]! += p[i - 3]!; for (let i = 0; i < p.length; i += 3) { const x = (p[i] = V_BOX.minX + p[i]! / 100), z = V_BOX.minZ + p[i + 1]! / 100, y = CURB_H + p[i + 2]! / 100, o = near(x, z), q = o % V_W; p[i + 1] = y; p[i + 2] = z; ids.push(corner(x, y, z, rise(q ? o - 1 : o, q < V_W - 1 ? o + 1 : o, 2 * V_CELL), rise(o >= V_W ? o - V_W : o, o + V_W < h.length ? o + V_W : o, 2 * V_CELL))); }
  for (let k = 0, o = 0, three: number[] = []; k < trim.of.length; k++) { three.push((o += trim.of[k]!)); if (three.length === 3) { tri(ids[three[0]!]!, ids[three[1]!]!, ids[three[2]!]!, three.flatMap((v) => [p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!])); three = []; } }
}
