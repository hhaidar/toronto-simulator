/**
 * How cars get from one road of the Don Valley to the next. In a city street a turn is a free curve across a wide crossing; down there two roads meet end to end or side by side with nothing but grass beyond their
 * edges. So the way follows the pavement: the lane it comes from up to the end of its road, then the lane it goes to, and what lies between the two evened out along all of it. Where a ramp meets a street at
 * street level it follows the ramp as far as that is a road of its own, and turns freely on the crossing.
 */
import type { RoadEdge } from '../shared/city-types.ts';
import { along, polyLength, project } from './util.ts';

const STEP = 1;
type At = [x: number, z: number, dx: number, dz: number];

/** `way` as it was laid between the ends of two lanes; the same ends, over the pavement of `a` and `b`. */
export function followed(a: RoadEdge, b: RoadEdge, way: ArrayLike<number>): number[] | null {
  const n = way.length; if (n < 4) return null;
  const A = a.pts, B = b.pts, LA = polyLength(A), LB = polyLength(B), x0 = way[0]!, z0 = way[1]!, x1 = way[n - 2]!, z1 = way[n - 1]!, pa = project(A, x0, z0), pb = project(B, x1, z1), meet = !a.back && !b.back ? [1, 1] : a.b === b.a ? [1, 1] : a.b === b.b ? [1, -1] : a.a === b.a ? [-1, 1] : a.a === b.b ? [-1, -1] : null,
    endA = !a.back ? 1 : meet ? meet[0]! : pa[1] > LA / 2 ? 1 : -1, endB = !b.back ? 1 : meet ? meet[1]! : pb[1] < LB / 2 ? 1 : -1; // (on a short road a lane may well begin beyond the middle)
  // along its own road towards the crossing, then away from it; the place across the road is kept
  const da = endA > 0 ? LA - pa[1] : pa[1], db = endB > 0 ? pb[1] : LB - pb[1], at = (p: ArrayLike<number>, s: number, sign: number): At => { const q = along(p, s); return [q[0], q[1], q[2] * sign, q[3] * sign]; }, beside = (q: At, x: number, z: number): number => -(x - q[0]) * q[3] + (z - q[1]) * q[2];
  const oa = beside(at(A, pa[1], endA), x0, z0), ob = beside(at(B, pb[1], endB), x1, z1), onA = (s: number): At => { const q = at(A, endA > 0 ? pa[1] + s : pa[1] - s, endA); return [q[0] - q[3] * oa, q[1] + q[2] * oa, q[2], q[3]]; }, onB = (u: number): At => { const q = at(B, endB > 0 ? u : LB - u, endB); return [q[0] - q[3] * ob, q[1] + q[2] * ob, q[2], q[3]]; };
  const fa = level(a, endA > 0 ? 1 : 0), fb = level(b, endB > 0 ? 0 : 1), out: number[] = [];
  if (fa === 0 && fb === 0) { // both lie down there: end to end
    const T = da + db, ea = onA(da), sb = onB(0); if (T < 4 || ea[2] * sb[2] + ea[3] * sb[3] < 0.5) return null; const jx = sb[0] - ea[0], jz = sb[1] - ea[1], m = Math.max(4, Math.round(T / STEP));
    // across the road only where there is room for it: on the wider one of the two
    const more = a.width - b.width, w0 = more < -1 && db > 8 ? da : 0, w1 = more > 1 ? Math.min(T, da > 8 ? da : da + 44) : T; // (a narrower one is still wide where it begins, src/shared/flare.ts)
    for (let k = 0; k <= m; k++) { const s = (T * k) / m, t = Math.max(0, Math.min(1, (s - w0) / (w1 - w0))), w = t * t * (3 - 2 * t); if (s < da) { const q = onA(s); out.push(q[0] + jx * w, q[1] + jz * w); } else { const q = onB(s - da); out.push(q[0] - jx * (1 - w), q[1] - jz * (1 - w)); } }
  } else { // on the slope of a ramp, freely over what is level, down the slope of the next
    const s1 = Math.max(0, da - fa), u0 = Math.min(db, fb), p = onA(s1), q = onB(u0), D = Math.hypot(q[0] - p[0], q[1] - p[1]), h = D * 0.42, k1 = Math.max(2, Math.round((D * 1.1) / STEP));
    for (let k = 0, m = Math.round(s1 / STEP); k < m; k++) { const r = onA((s1 * k) / m); out.push(r[0], r[1]); }
    for (let k = 0; k <= k1; k++) { const t = k / k1, r = 1 - t, c0 = r * r * r, c1 = 3 * r * r * t, c2 = 3 * r * t * t, c3 = t * t * t; out.push(p[0] * c0 + (p[0] + p[2] * h) * c1 + (q[0] - q[2] * h) * c2 + q[0] * c3, p[1] * c0 + (p[1] + p[3] * h) * c1 + (q[1] - q[3] * h) * c2 + q[1] * c3); }
    for (let k = 1, m = Math.round((db - u0) / STEP); k <= m; k++) { const r = onB(u0 + ((db - u0) * k) / m); out.push(r[0], r[1]); }
  }
  const m = out.length / 2 - 1; out[0] = x0; out[1] = z0; out[m * 2] = x1; out[m * 2 + 1] = z1;
  for (let round = 0; round < 8; round++) for (let odd = 1; odd < 3; odd++) for (let k = odd; k < m; k += 2) for (const c of [0, 1]) out[k * 2 + c] = (out[k * 2 - 2 + c]! + out[k * 2 + c]! * 2 + out[k * 2 + 2 + c]!) / 4; // (no corner where they join)
  return out;
}
/** Metres at that end of a road which lie at street level: 0 for one that goes on below, no end for a street. */
export function level(e: RoadEdge, end: 0 | 1): number {
  if (!e.elev) return Infinity; const y = e.elev, n = y.length, at = (i: number) => (end ? n - 1 - i : i); let s = 0; if (Math.abs(y[at(0)]!) > 0.02) return 0;
  for (let i = 1; i < n && Math.abs(y[at(i)]!) < 0.02; i++) s += Math.hypot(e.pts[at(i) * 2]! - e.pts[at(i - 1) * 2]!, e.pts[at(i) * 2 + 1]! - e.pts[at(i - 1) * 2 + 1]!); return s;
}

/**
 * Which lane leads where when low roads join and part: the lanes that arrive, counted from the left, go on into those that leave, counted from the left. Where there are more on one side the outer ones share.
 * `legs`: every road at the place with its lanes there, the one at the kerb first, and which way it leads away from it. Pairs of lanes, or null where a street has a part in it.
 */
export function paired(legs: readonly { e: RoadEdge; dx: number; dz: number; in: readonly number[]; out: readonly number[] }[]): Set<string> | null {
  if (legs.some((l) => !l.e.elev || (l.in.length && l.out.length))) return null; const from = legs.filter((l) => l.in.length), to = legs.filter((l) => l.out.length); if (!from.length || !to.length) return null;
  // from the left to the right: by where a road is some way off (dx, dz point away from the junction), as seen by somebody who drives through
  const w = [...from, ...to].reduce((a, b) => (b.e.width > a.e.width ? b : a)), sign = w.out.length ? 1 : -1, ux = w.dx * sign, uz = w.dz * sign, place = (l: (typeof legs)[number]): number => { const p = l.e.pts, L = polyLength(p), out = l.out.length > 0, q = along(p, out ? Math.min(L, 60) : Math.max(0, L - 60)), o = along(p, out ? 0 : L); return -(q[0] - o[0]) * uz + (q[1] - o[1]) * ux + (-o[0] * uz + o[1] * ux); };
  if (from.some((q) => to.some((t) => -(q.dx * t.dx + q.dz * t.dz) < 0.3))) return null; const order = (l: typeof from): typeof from => l.map((q) => [place(q), q] as const).sort((a, b) => a[0] - b[0]).map((q) => q[1]), a = order(from).flatMap((l) => [...l.in].reverse()), b = order(to).flatMap((l) => [...l.out].reverse()), out = new Set<string>(), n = Math.max(a.length, b.length);
  for (let k = 0; k < n; k++) out.add(`${a[Math.min(k, a.length - 1)]},${b[Math.min(k, b.length - 1)]}`); return out;
}

/** How far from its end a ramp bends round sharply, because the crossing it leads to was drawn as one point: its lanes end before that. */
export function kink(pts: readonly number[], end: 0 | 1): number {
  const n = pts.length / 2, at = (k: number): number => (end ? n - 1 - k : k) * 2; let run = 0, far = 0;
  for (let k = 1; k < n - 1 && run < 12; k++) { const o = at(k - 1), p = at(k), q = at(k + 1), ax = pts[p]! - pts[o]!, az = pts[p + 1]! - pts[o + 1]!, bx = pts[q]! - pts[p]!, bz = pts[q + 1]! - pts[p + 1]!; run += Math.hypot(ax, az); if (Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) > 0.6) far = run + 1; }
  return far;
}
