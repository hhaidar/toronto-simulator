/**
 * Wipers of buses, trucks and trams. Their screens stand nearly upright and begin well above the arms: so these are laid out on the front as one sees it. The arm turns on the sheet metal below the
 * glass and holds a blade of its real length by the middle; the blade does not point at the pivot, it rests level along the lower edge. Their sizes are in wiper-list.ts, cars have theirs in features.ts.
 */
import { type Geo, type PartDef, v3, type V2, type V3 } from '../../../core/geo.ts';
import type { Body } from './body.ts';
import { WIPE } from './features.ts';
import { FINE } from './fine.ts';
import { VM } from './mats.ts';
import { mix } from './math.ts';
import { barProfile, pod, sweep } from './parts.ts';
import type { Wiper } from './wiper-list.ts';

/** The plane in which an arm turns: it touches the front at the pivot, or looks along `n`; u runs to the right, v up. `height`: how far the front is above it, so far along u and v. */
interface Plane { o: V3; n: V3; u: V3; v: V3; height(p: number, q: number): number; flat(at: V2): V2 }
function plane(b: Body, at: V2, way?: V3): Plane {
  const hit = (x: number, y: number): { p: V3; n: V3 } => { const h = b.s.face(Math.abs(x), y); return x < 0 ? { p: [-h.p[0], h.p[1], h.p[2]], n: [-h.n[0], h.n[1], h.n[2]] } : h; };
  const { p: o, n: own } = hit(...at), n = way ?? own, u = v3.norm([-n[2], 0, n[0]]), v = v3.cross(u, n), flat = (a: V2): V2 => { const r = v3.sub(hit(...a).p, o); return [v3.dot(r, u), v3.dot(r, v)]; };
  const height = (p: number, q: number): number => { let x = o[0] + u[0] * p + v[0] * q, y = o[1] + v[1] * q, h = 0; for (let i = 0; i < 6; i++) { const r = v3.sub(hit(x, y).p, o), dp = p - v3.dot(r, u), dq = q - v3.dot(r, v); h = v3.dot(r, n); x += dp * u[0] + dq * v[0]; y += dq * v[1]; } return h; };
  return { o, n, u, v, height, flat };
}
const turned = ([p, q]: V2, a: number): V2 => [p * Math.cos(a) - q * Math.sin(a), p * Math.sin(a) + q * Math.cos(a)];
/** Solves the equations S x = r, a few of them. */
function solved(S: number[][], r: number[]): number[] {
  const m = S.map((l, i) => [...l, r[i]!]), k = r.length; for (let i = 0; i < k; i++) { let p = i; for (let j = i + 1; j < k; j++) if (Math.abs(m[j]![i]!) > Math.abs(m[p]![i]!)) p = j; [m[i], m[p]] = [m[p]!, m[i]!]; for (let j = 0; j < k; j++) if (j !== i) { const f = m[j]![i]! / m[i]![i]!; for (let c = i; c <= k; c++) m[j]![c]! -= f * m[i]![c]!; } }
  return m.map((l, i) => l[k]! / l[i]!);
}
/** The part that turns by `turn` WIPEs and has the points `on` of the front at rest. The front falls away towards the corners: so the plane in which it turns is tilted and it rises and sinks on its way, both fitted to the front. */
function arm(b: Body, at: V2, on: V2[], turn: number): { P: Plane; def: PartDef; on: V2[]; /** What is left where the front comes out too far on the way. */ lift: number } {
  let P = plane(b, at), rise: V2 = [0, 0], q = on.map(P.flat), lift = 0;
  for (let k = 0; k < 3; k++) {
    const m = k < 2 ? 4 : 2, S = Array.from({ length: m }, () => new Array<number>(m).fill(0)), r = new Array<number>(m).fill(0), all: [number[], number][] = [];
    for (let i = 1; i <= 8; i++) for (const w of q) { const a = (WIPE * turn * i) / 8, l = w[0] ** 2 + w[1] ** 2, t = turned(w, a); all.push([[l * Math.sin(a) ** 2, l * Math.sin(a) * Math.cos(a), t[0] - w[0], t[1] - w[1]].slice(0, m), P.height(...t) - P.height(...w)]); }
    for (const [f, y] of all) f.forEach((u, c) => { r[c]! += u * y; f.forEach((v, d) => { S[c]![d]! += u * v; }); }); const x = solved(S, r); rise = [x[0]!, x[1]!];
    if (k < 2) { const n = v3.sub(P.n, v3.add(v3.scale(P.u, x[2]!), v3.scale(P.v, x[3]!))); P = plane(b, at, v3.norm([n[0], Math.max(0, n[1]), n[2]])); q = on.map(P.flat); } // (a part only says x and z of its plane: it cannot look down)
    else lift = Math.max(...all.map(([f, y]) => y - f.reduce((l, v, c) => l + v * x[c]!, 0)));
  }
  return { P, def: { kind: 'wipe', pivot: P.o, radius: P.n[0], rate: P.n[2], turn, rise }, on: q, lift: Math.max(0, lift - 0.001) };
}
export function wipers(g: Geo, b: Body, list: readonly Wiper[]): void {
  for (const w of list) {
    const front = [0, 0.25, 0.5, 0.75, 1].map((t): V2 => [mix(w.blade[0][0], w.blade[1][0], t), mix(w.blade[0][1], w.blade[1][1], t)]), one = w.twin ? undefined : arm(b, w.at, front, w.turn ?? 1), P = one?.P ?? plane(b, w.at), a = P.flat(w.blade[0]), c = P.flat(w.blade[1]), m: V2 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], lift = (w.up ?? 0) + (one?.lift ?? 0), along = (t: number): V2 => [mix(a[0], c[0], t), mix(a[1], c[1], t)], few = [0, 0.25, 0.5, 0.75, 1].map(along);
    /** Points above the front, for a place in a plane. */ const over = (Q: Plane, [p, q]: V2, up: number): V3 => v3.add(v3.add(Q.o, v3.scale(Q.u, p)), v3.add(v3.scale(Q.v, q), v3.scale(Q.n, Q.height(p, q) + up + lift)));
    if (one) { g.beginPart(one.def); blade(g, (t, up) => over(P, along(t), up), P.n, w.wide); rod(g, (t, up) => over(P, [m[0] * t, m[1] * t], up), P.n, w.wide); g.endPart(); continue; }
    const half = Math.atan2(m[0], m[1]), turn = (2 * half) / WIPE, r = Math.hypot(...m), e = (w.twin ?? 0) / 2, rise = few.map((q) => P.height(q[0] - m[0], q[1] - m[1] + r) - P.height(...q)); // (halfway across)
    g.beginPart({ kind: 'blade', pivot: P.o, radius: P.n[0], rate: P.n[2], turn, rise: [r, (Math.max(...rise) + Math.min(...rise)) / 2] }); blade(g, (t, up) => over(P, along(t), up), P.n, w.wide);
    g.use(VM.gap); sweep(g, [over(P, [m[0] - e - 0.012, m[1]], 0.02), over(P, [m[0] + e + 0.012, m[1]], 0.02)], P.n, barProfile(0.034, 0.009), {}); g.endPart();
    for (const s of [-1, 1]) { const x = w.at[0] + s * e, mid = front[2]!, { P: Q, def, on } = arm(b, [x, w.at[1]], [0.5, 0.75, 1].map((t): V2 => [x + (mid[0] - w.at[0]) * t, mix(w.at[1], mid[1], t)]), turn), to = on[2]!; g.beginPart(def); rod(g, (t, up) => over(Q, [to[0] * t, to[1] * t], up), Q.n, 0.8); g.endPart(); }
  }
}
type On = (t: number, up: number) => V3;
/** The blade: its rubber on the glass, in a holder as wide as a finger; `k` = how much wider. On the finest level with the bow that presses it down, and its claws. */
function blade(g: Geo, on: On, n: V3, k = 1): void {
  g.use(VM.gap); if (!FINE.on) { sweep(g, [on(0, 0.01), on(0.5, 0.01), on(1, 0.01)], n, barProfile(0.0165 * k, 0.015), {}); return; }
  const line = (c: number, up: (t: number) => number, t0 = 0, t1 = 1): V3[] => Array.from({ length: c + 1 }, (_, i) => { const t = mix(t0, t1, i / c); return on(t, up(t)); });
  sweep(g, line(10, () => 0.0055), n, barProfile(0.005, 0.009), {}); sweep(g, line(10, () => 0.012), n, barProfile(0.0155 * k, 0.006, 0.0018), { flat: false });
  sweep(g, line(12, (t) => 0.0175 + 0.0085 * (1 - Math.abs(2 * t - 1) ** 2.4), 0.12, 0.88), n, (t) => barProfile(mix(0.0115, 0.0175, 1 - Math.abs(2 * t - 1)) * k, 0.0055, 0.0015), { flat: false }); for (const t of [0.12, 0.31, 0.69, 0.88]) sweep(g, [on(t - 0.012, 0.0135), on(t + 0.012, 0.0135)], n, barProfile(0.0195 * k, 0.0105, 0.0025), {});
}
/** The arm from its pivot to the middle of the blade, an inch wide where it begins, `k` = how much wider; on the finest level with the head that turns on the shaft, the joint behind it and the hose of the washer. */
function rod(g: Geo, on: On, n: V3, k = 1): void {
  g.use(VM.gap); if (!FINE.on) { g.cylinder(on(0, -0.012), on(0, 0.036), 0.025 * k, 0.022 * k, 6, 'top'); sweep(g, [on(0, 0.028), on(0.5, 0.031), on(1, 0.025)], n, (t) => barProfile(mix(0.026, 0.019, t) * k, 0.01), {}); return; }
  g.cylinder(on(0, -0.012), on(0, 0.034), 0.027 * k, 0.024 * k, 18, 'top'); g.cylinder(on(0, 0.032), on(0, 0.045), 0.0125 * k, 0.0105 * k, 12, 'top'); sweep(g, [on(0, 0.0255), on(0.1, 0.0285), on(0.2, 0.0305)], n, (t) => barProfile(mix(0.04, 0.03, t) * k, 0.0155, 0.0035), { flat: false });
  sweep(g, Array.from({ length: 11 }, (_, i) => { const t = mix(0.17, 1, i / 10); return on(t, 0.0305 + 0.004 * Math.sin(t * Math.PI) - 0.004 * t); }), n, (t) => barProfile(mix(0.025, 0.018, t) * k, mix(0.0095, 0.007, t), 0.0018), { flat: false });
  g.tube(Array.from({ length: 9 }, (_, i) => { const t = mix(0.04, 0.94, i / 8); return on(t, 0.0385 + 0.004 * Math.sin(t * Math.PI) - 0.005 * t); }), 0.0028, 5); const c = on(1, 0.0245), d = v3.norm(v3.sub(on(1, 0.0245), on(0.97, 0.0245))), q = (s: number, r: number, e = 3): { c: V3; r: V2; e: number } => ({ c: v3.add(c, v3.scale(d, s)), r: [r * k, r * 0.7], e }); pod(g, [q(-0.036, 0.0005), q(-0.031, 0.011), q(0, 0.0155), q(0.016, 0.0125), q(0.02, 0.0005)], 8);
}
