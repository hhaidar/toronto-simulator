/**
 * Where the visitors of the fair walk: closed lines about which people go round in lanes, to the right of each other, and which lead round whatever stands in the way. Nobody decides anything:
 * a lane is a belt with places for small groups, all of one lane walk at one speed, so nobody runs into anybody, and how many places are taken depends on the hour.
 */
import { ACT } from '../../sim/types.ts';
import { KINDS, type Kind } from './layout.ts';
import { curb } from './plan.ts';
import { pick } from './rides.ts';

type P = readonly [number, number];
/** A lane: points every half metre, x and z one after the other, closed. */ export interface Lane { line: Float32Array; n: number; long: number; /** metres a second */ pace: number; /** places for groups, one every `gap` metres, and how many of them are taken when the fair is full */ slots: number; gap: number; full: number; /** thinned out in the evening, full in the morning: where children go */ kids: boolean }
interface Street { ring?: readonly P[]; path?: readonly P[]; /** lanes to either side of the line (of a path: so many each way) */ lanes: number; full: number; kids?: boolean; /** metres from the line to the first lane */ from?: number }
const along = (x0: number, x1: number, back: number, step = 12): P[] => { const o: P[] = [], n = Math.ceil(Math.abs(x1 - x0) / step); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; o.push([x, curb(x)[0] - back]); } return o; };
export const STREETS: readonly Street[] = [
  { ring: [[-3397, 716.6], [-3081, 716.6], [-3081, 756.5], [-3397, 756.5]], lanes: 2, full: 0.95 }, // both ways of the big midway
  { ring: [[-3073.5, 714.5], [-3019, 714.5], [-3019, 757.5], [-3073.5, 757.5]], lanes: 1, full: 0.85 }, // round the tower
  { path: along(-3434, -3056, 8.6), lanes: 2, full: 0.9 }, { path: along(-3050, -2646, 9.6, 30), lanes: 2, full: 0.55 }, // the boulevard, the roadway before the stands
  { path: [[-3336.8, 709.5], [-3339.3, 731], [-3338.8, 756]], lanes: 1, full: 0.5 }, { path: [[-3257.5, 695], [-3262, 715], [-3262.5, 754]], lanes: 1, full: 0.6 }, { path: [[-3189.4, 688], [-3188.6, 716], [-3190, 754]], lanes: 1, full: 0.6 }, { path: [[-3127, 686], [-3126.6, 716], [-3126, 754]], lanes: 1, full: 0.6 }, { path: [[-3080.5, 680], [-3078.5, 716]], lanes: 1, full: 0.9 }, // across
  { path: [[-3187, 691.6], [-3150, 691.8], [-3084, 690.6]], lanes: 1, full: 0.75 }, // under the sky ride
  { path: [[-3262, 760], [-3256, 776], [-3252, 794], [-3202, 793.4]], lanes: 1, full: 0.25 }, { path: [[-3149, 760], [-3149, 786], [-3148, 812]], lanes: 1, full: 0.4 }, { path: [[-3110, 758], [-3096, 768], [-3090, 786], [-3098, 800]], lanes: 1, full: 0.35 },
  { ring: [[-3208.5, 542.2], [-3148.2, 542.2], [-3148.2, 648.4], [-3208.5, 648.4]], lanes: 2, full: 0.95 }, { path: [[-3206, 597], [-3152, 597]], lanes: 1, full: 0.8 }, { path: [[-3172, 562.4], [-3150, 562.4]], lanes: 1, full: 0.6 }, { path: [[-3146, 526], [-3182, 526], [-3208, 527], [-3209, 541]], lanes: 1, full: 0.6 }, { path: [[-3148, 556], [-3120, 559], [-3118, 536], [-3146, 534]], lanes: 1, full: 0.4 }, // between stadium and Coliseum
  { path: [[-3093, 668], [-3095, 636], [-3101, 552], [-3103, 522]], lanes: 1, full: 0.7 }, { path: [[-3148, 650], [-3146, 662], [-3120, 668]], lanes: 1, full: 0.8 },
  { ring: [[-3653, 422.6], [-3595.6, 422.6], [-3595.6, 446.4], [-3653, 446.4]], lanes: 1, full: 0.8, kids: true }, { path: [[-3622, 446], [-3621.5, 474], [-3601, 486]], lanes: 1, full: 0.6, kids: true }, { path: [[-3600, 446], [-3582, 440], [-3574, 432], [-3575, 410], [-3594, 402]], lanes: 1, full: 0.4, kids: true },
];
const WIDE = 1.75, STEP = 0.5;

/** Smooth closed line through the corners, evenly spaced; a path goes there and back. */
function centre(s: Street, off: number): number[][] {
  const src = (s.ring ?? s.path)!, pts: P[] = s.ring ? [...src] : [...src, ...[...src].reverse()], n = pts.length, o: number[][] = [];
  if (s.ring) { for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n]!, b = pts[i]!, c = pts[(i + 1) % n]!, u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(u[0]!, u[1]!), lv = Math.hypot(v[0]!, v[1]!), R = Math.min(5, lu / 3, lv / 3) ; for (let k = 0; k <= 6; k++) { const t = k / 6, p = [b[0] - (u[0]! / lu) * R, b[1] - (u[1]! / lu) * R], q = [b[0] + (v[0]! / lv) * R, b[1] + (v[1]! / lv) * R]; o.push([0, 1].map((e) => p[e]! * (1 - t) ** 2 + 2 * b[e as 0 | 1] * t * (1 - t) + q[e]! * t * t)); } } }
  else for (const p of pts) o.push([p[0], p[1]]);
  return shift(o, off, !s.ring);
}
const norm = (a: readonly number[], b: readonly number[]): [number, number] => { const x = b[0]! - a[0]!, z = b[1]! - a[1]!, l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
/** The line moved to its left by `off` (outwards for rings that run clockwise on the map); at the ends of a path round in a half circle. */
function shift(l: number[][], off: number, thin: boolean): number[][] {
  const n = l.length, o: number[][] = []; for (let i = 0; i < n; i++) { const a = l[(i + n - 1) % n]!, b = l[i]!, c = l[(i + 1) % n]!;
    if (thin && Math.hypot(b[0]! - c[0]!, b[1]! - c[1]!) < 1e-6) { const [x, z] = norm(a, b); for (let k = 0; k <= 6; k++) { const t = (k / 6) * Math.PI, u = Math.sin(t), v = Math.cos(t); o.push([b[0]! + (z * v + x * u) * off, b[1]! + (-x * v + z * u) * off]); } i++; if (i === n) break; continue; }
    const p = norm(a, b), q = norm(b, c); let nx = p[1] + q[1], nz = -(p[0] + q[0]); const m = Math.hypot(nx, nz) || 1; nx /= m; nz /= m; const k = Math.max(0.5, nx * p[1] - nz * p[0]); o.push([b[0]! + (nx * off) / k, b[1]! + (nz * off) / k]); }
  return o;
}
function even(l: readonly number[][], step: number): number[][] { const n = l.length, o: number[][] = []; let L = 0; const at = [0]; for (let i = 0; i < n; i++) at.push((L += Math.hypot(l[(i + 1) % n]![0]! - l[i]![0]!, l[(i + 1) % n]![1]! - l[i]![1]!))); const m = Math.max(8, Math.round(L / step)); let j = 0; for (let i = 0; i < m; i++) { const s = (i / m) * L; while (at[j + 1]! < s) j++; const t = (s - at[j]!) / Math.max(1e-6, at[j + 1]! - at[j]!), a = l[j]!, b = l[(j + 1) % n]!; o.push([a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t]); } return o; }

/** Circles that people walk round: what is solid at the fair, those who queue, and `more` (lamps, trees, bins). */
export function obstacles(more: readonly (readonly [number, number, number])[]): [number, number, number][] {
  const o: [number, number, number][] = more.map((q) => [q[0], q[1], q[2]]); for (const k of KINDS as readonly Kind[]) for (const [x, z, yaw] of k.at) { const c = Math.cos(yaw), s = Math.sin(yaw), put = (a: number, b: number, r: number): void => { o.push([x + c * a + s * b, z - s * a + c * b, r]); };
    for (const q of k.solid) { if (q.length === 3) { put(q[0], q[1], q[2]); continue; } const w = q[2] - q[0], d = q[3] - q[1], r = Math.max(0.12, Math.min(w, d, 5) / 2), nx = Math.max(1, Math.ceil(w / (r * 1.3))), nz = Math.max(1, Math.ceil(d / (r * 1.3))); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) put(nx > 1 ? q[0] + r + ((w - 2 * r) * i) / (nx - 1) : (q[0] + q[2]) / 2, nz > 1 ? q[1] + r + ((d - 2 * r) * j) / (nz - 1) : (q[1] + q[3]) / 2, nx > 1 && nz > 1 ? r * 1.12 : r); }
    const l = k.wait?.line; if (l) for (let i = 0; i < l[4]; i += 1) put(l[0] + l[2] * i, l[1] + l[3] * i, 0.35); const e = k.wait?.pens; if (e) put(e[0], e[3] - 0.5, 0.4);
  } return o;
}
/** Open ground where people stand about: x0, z0, x1, z1 and how many there are, 0..1. */
const OPEN: readonly (readonly [number, number, number, number, number])[] = [[-3398, 688, -3082, 760, 0.45], [-3074, 690, -3016, 772, 0.4], [-3398, 760, -3090, 772, 0.35], [-3214, 538, -3142, 652, 0.42], [-3108, 530, -3096, 650, 0.35], [-3654, 418, -3594, 450, 0.55], [-3652, 450, -3578, 484, 0.3], [-2627, 630, -2604, 652, 0.5], [-3204, 772, -3150, 800, 0.4]];
/** Groups of two to five who stand together and talk, eat or look at a phone, wherever nobody walks and nothing stands: x, z, yaw, what they do. */
export function idlers(round: readonly (readonly [number, number, number])[], ways: readonly Lane[]): [number, number, number, number][] {
  const G = 6, grid = new Map<number, [number, number, number][]>(), put = (x: number, z: number, r: number): void => { for (let a = Math.floor((x - r - 1.6) / G); a <= Math.floor((x + r + 1.6) / G); a++) for (let b = Math.floor((z - r - 1.6) / G); b <= Math.floor((z + r + 1.6) / G); b++) { const k = a * 65536 + b, l = grid.get(k); if (l) l.push([x, z, r]); else grid.set(k, [[x, z, r]]); } };
  for (const [x, z, r] of round) put(x, z, r); for (const a of ways) for (let i = 0; i < a.n; i += 2) put(a.line[i * 2]!, a.line[i * 2 + 1]!, 0.55); const o: [number, number, number, number][] = [], A = [ACT.Talk, ACT.Idle, ACT.Laugh, ACT.Drink, ACT.Talk, ACT.Phone];
  OPEN.forEach(([x0, z0, x1, z1, much], q) => { for (let i = 0; i < Math.floor((x1 - x0) / 3.6); i++) for (let j = 0; j < Math.floor((z1 - z0) / 3.6); j++) { const e = q * 977 + i * 31 + j * 7.3; if (pick(e) > much) continue; const x = x0 + (i + 0.25 + 0.5 * pick(e + 0.2)) * 3.6, z = z0 + (j + 0.25 + 0.5 * pick(e + 0.4)) * 3.6, n = 1 + Math.floor(pick(e + 0.6) * 4.3), R = n < 2 ? 0 : 0.42 + n * 0.09, turn = pick(e + 0.8) * 6.283;
    if ((grid.get(Math.floor(x / G) * 65536 + Math.floor(z / G)) ?? []).some(([a, b, r]) => Math.hypot(a - x, b - z) < r + R + 0.45)) continue; for (let k = 0; k < n; k++) { const a = turn + (k / n) * 6.283 + 0.3 * (pick(e + k) - 0.5); o.push([x + Math.cos(a) * R, z + Math.sin(a) * R, n < 2 ? turn : Math.atan2(Math.cos(a), Math.sin(a)), A[Math.floor(pick(e + k * 0.37 + 0.1) * A.length)]!]); } put(x, z, R + 0.5); } });
  return o;
}
/** All lanes. `round`: circles nobody walks into. */
export function lanes(round: readonly (readonly [number, number, number])[]): Lane[] {
  const G = 8, grid = new Map<number, number[]>(), key = (x: number, z: number): number => Math.floor(x / G) * 65536 + Math.floor(z / G); round.forEach(([x, z, r], i) => { for (let a = Math.floor((x - r - 2) / G); a <= Math.floor((x + r + 2) / G); a++) for (let b = Math.floor((z - r - 2) / G); b <= Math.floor((z + r + 2) / G); b++) { const k = a * 65536 + b, l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); } });
  const out: Lane[] = []; STREETS.forEach((s, q) => { for (let side = 0; side < (s.ring ? 2 : 1); side++) for (let i = 0; i < s.lanes; i++) {
    const off = (side ? -1 : 1) * (WIDE * (i + 0.5) + 0.15); let l = even(centre(s, off), STEP); if (side) l.reverse(); const n = l.length, home = l.map((p) => [p[0]!, p[1]!]);
    for (let pass = 0; pass < 26; pass++) { // out of whatever stands there, then smooth again
      for (const p of l) for (const k of grid.get(key(p[0]!, p[1]!)) ?? []) { const [x, z, r] = round[k]!, dx = p[0]! - x, dz = p[1]! - z, d = Math.hypot(dx, dz) || 0.01, R = r + 0.62; if (d < R) { p[0] = x + (dx / d) * R; p[1] = z + (dz / d) * R; } }
      if (pass < 25) l = l.map((p, j) => { const a = l[(j + n - 1) % n]!, b = l[(j + 1) % n]!, h = home[j]!; return [0, 1].map((e) => p[e]! * 0.46 + (a[e]! + b[e]!) * 0.25 + h[e]! * 0.04); });
    }
    l = even(l, STEP); let long = 0; for (let j = 0; j < l.length; j++) long += Math.hypot(l[(j + 1) % l.length]![0]! - l[j]![0]!, l[(j + 1) % l.length]![1]! - l[j]![1]!);
    const slots = Math.max(1, Math.round(long / 2.9)); out.push({ line: Float32Array.from(l.flat()), n: l.length, long, pace: 0.62 + 0.34 * pick(q * 7 + i * 3 + side), slots, gap: long / slots, full: s.full, kids: s.kids ?? false });
  } }); return out;
}
