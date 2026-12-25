/**
 * Escalators: the way of their steps and their shape, once for everybody who needs it: the rooms that are traced (tools/textures/interiors/hall.ts), the steps that
 * move behind the glass (src/world/guests.ts, `step` and `ride` in guests.wgsl) and the people who stand on them.
 * Everything is measured from the lower comb, where the steps come out of the floor: `a` metres on towards the upper end, `y` up, `x` to the right of whoever goes up.
 * The steps run level for a metre at both ends, bend, and climb at 30 degrees. `s` = metres along that way, the length of the chain that carries them.
 */
export interface Ride { /** lower comb: from the left wall, height of the floor, behind the glass */ at: [number, number, number]; /** where it climbs to: 0 = towards the street, positive turns to the viewer's right, as for `yaw` of RoomSpot */ yaw: number; rise: number; /** 1 = carries people up, -1 = down */ up: 1 | -1 }
export const RIDE = { /** metres a second */ speed: 0.5, /** one step after the other */ pitch: 0.4, /** half the width of a step */ half: 0.5, /** level part at either end, radius of the bends */ flat: 1, bend: 1.6, /** the steps lie so much over the floor: under them it may simply go on */ lift: 0.014, /** half the width over all; the handrail's middle, from the middle and above the steps */ out: 0.7, hand: 0.6, high: 0.965, /** the balustrade ends so far beyond the combs, the landing plate too */ newel: 0.92, plate: 1.6, /** the cladding hangs so far below the steps */ deep: 0.92 } as const;
const T = Math.PI / 6, ARC = RIDE.bend * T, SINK = RIDE.bend * (1 - Math.cos(T)), climb = (rise: number): number => (rise - 2 * SINK) / Math.sin(T);
/** Length of the way of the steps, comb to comb; and how far apart the combs are on the plan. */
export const rideLength = (rise: number): number => 2 * RIDE.flat + 2 * ARC + climb(rise);
export const rideRun = (rise: number): number => 2 * RIDE.flat + RIDE.bend + climb(rise) * Math.cos(T);
/** A place on the way of the steps: how far on, how high, and the slope there. The same as `rideAt` in guests.wgsl. */
export function rideAt(rise: number, s: number): [a: number, y: number, slope: number] {
  const { flat, bend } = RIDE, L = rideLength(rise), run = rideRun(rise); if (s <= flat) return [s, 0, 0]; if (s >= L - flat) return [run - (L - s), rise, 0];
  if (s < flat + ARC) { const q = (s - flat) / bend; return [flat + bend * Math.sin(q), bend * (1 - Math.cos(q)), Math.tan(q)]; }
  if (s > L - flat - ARC) { const q = (L - flat - s) / bend; return [run - flat - bend * Math.sin(q), rise - bend * (1 - Math.cos(q)), Math.tan(q)]; }
  const w = s - flat - ARC; return [flat + bend / 2 + w * Math.cos(T), SINK + w * Math.sin(T), Math.tan(T)];
}
/** How far the steps have moved on at a time, less than one step. */
export const rideTurn = (r: Pick<Ride, 'up'>, time: number): number => { const q = (time * RIDE.speed) / RIDE.pitch, f = q - Math.floor(q); return (r.up > 0 ? f : (1 - f) % 1) * RIDE.pitch; };
/** Where somebody stands who has been carried for `t` seconds: in the middle of a step, which they reach and leave with the last paces. Of every `of` steps they take number `n`: so two who come by different ways never share one. Metres on, height. */
export function rideStand(r: Ride, t: number, time: number, n = 0, of = 1): [a: number, y: number] {
  const L = rideLength(r.rise), gone = t * RIDE.speed, s = (r.up > 0 ? gone : L - gone) - RIDE.pitch / 2, o = r.up * time * RIDE.speed + n * RIDE.pitch, p = RIDE.pitch * of, on = Math.round((s - o) / p - 1e-4) * p + o, k = Math.max(0, Math.min(1, gone / 0.7, (L - gone) / 0.7)), q = s + (on - s) * k * k * (3 - 2 * k), [a, y, m] = rideAt(r.rise, q); return [a + RIDE.pitch / 2 - 0.05 * Math.min(1, m * 2), y + RIDE.lift];
}

/** What a face is made of: brushed steel, black rubber of the handrail (uv.x = metres along it), yellow comb, ribbed plate, cladding, dark skirt, clear glass, a step (uv = metres across and along). */
export type RideStuff = 'steel' | 'rubber' | 'comb' | 'plate' | 'clad' | 'skirt' | 'glass' | 'step';
export const RIDE_STUFF: readonly RideStuff[] = ['steel', 'rubber', 'comb', 'plate', 'clad', 'skirt', 'glass', 'step'];
type P3 = [number, number, number];
/** Four corners, seen from outside against the clock; x to the right, y up, z = minus the way on. */
export interface RideFace { of: RideStuff; p: [P3, P3, P3, P3]; n: [P3, P3, P3, P3]; uv: [[number, number], [number, number], [number, number], [number, number]] }
const unit = (v: P3): P3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, normal = (a: P3, b: P3, c: P3): P3 => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as P3, v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as P3; return unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); };

/** Everything of an escalator that stands still, and the handrails: no two faces lie in one plane, nothing touches the steps. */
export function rideFaces(rise: number): RideFace[] {
  const out: RideFace[] = [], { flat, half, lift, hand, high, newel, plate, deep } = RIDE, L = rideLength(rise), run = rideRun(rise), put = (of: RideStuff, a: P3, b: P3, c: P3, d: P3, uv: RideFace['uv'] = [[0, 0], [1, 0], [1, 1], [0, 1]]): void => { const n = normal(a, b, c); out.push({ of, p: [a, b, c, d], n: [n, n, n, n], uv }); };
  const bends = (from: number): number[] => Array.from({ length: 5 }, (_, i) => from + (ARC * i) / 4), way = [-newel + 0.1, 0, ...bends(flat), ...bends(L - flat - ARC), L, L + newel - 0.1].map((s) => { const [a, y] = rideAt(rise, s); return { s, a, y: y + lift }; });
  // along the way: the same section everywhere, x from the middle, y above the steps; side = 1 right, -1 left
  const strip = (of: RideStuff, side: number, x0: number, y0: number, x1: number, y1: number): void => { for (let i = 0; i + 1 < way.length; i++) { const p = way[i]!, q = way[i + 1]!, A: P3 = [side * x0, p.y + y0, -p.a], B: P3 = [side * x0, q.y + y0, -q.a], C: P3 = [side * x1, q.y + y1, -q.a], D: P3 = [side * x1, p.y + y1, -p.a]; if (side > 0) put(of, A, B, C, D, [[p.s, 0], [q.s, 0], [q.s, 1], [p.s, 1]]); else put(of, B, A, D, C, [[q.s, 0], [p.s, 0], [p.s, 1], [q.s, 1]]); } };
  const O = RIDE.out, I = half + 0.006, G = hand;
  for (const side of [1, -1]) {
    strip('skirt', side, I, -0.4, I, 0.15); strip('steel', side, I, 0.15, half + 0.07, 0.2); strip('steel', side, half + 0.07, 0.2, O, 0.2); strip('clad', side, O, 0.2, O, -deep); strip('glass', side, G, 0.2, G, high - 0.045);
    strip('steel', side, G - 0.018, high - 0.045, G - 0.018, high - 0.016); strip('steel', side, G + 0.018, high - 0.016, G + 0.018, high - 0.045); strip('steel', side, G + 0.018, high - 0.045, G - 0.018, high - 0.045);
    // ends of the low box that carries the glass
    for (const end of [0, 1]) { const q = way[end ? way.length - 1 : 0]!, X0 = side * I, X1 = side * O, y0 = q.y - lift, k = end ? -1 : 1, a = q.a, a1 = a - k * 0.12, L0: P3 = [Math.min(X0, X1), y0, -a1], R0: P3 = [Math.max(X0, X1), y0, -a1], L1: P3 = [L0[0], q.y + 0.2, -a], R1: P3 = [R0[0], q.y + 0.2, -a]; if (end) put('steel', R0, L0, L1, R1); else put('steel', L0, R0, R1, L1); for (const [x, m] of [[X0, -side], [X1, side]] as const) { const A: P3 = [x, y0, -a1], B: P3 = [x, y0, -a], C: P3 = [x, q.y + 0.2, -a]; if (m * k > 0) put('steel', A, B, C, C); else put('steel', B, A, C, C); } }
    // the handrail runs round at both ends and back below: a flat band with round edges
    const r = (high - 0.26) / 2, yc = high - r, turnAt = newel - r - 0.02, path: { a: number; y: number; up: [number, number] }[] = []; for (let i = 0; i <= 9; i++) { const q = -Math.PI / 2 - 0.35 + ((Math.PI + 0.35) * i) / 9; path.push({ a: -turnAt - r * Math.cos(q), y: lift + yc + r * Math.sin(q), up: [-Math.cos(q), Math.sin(q)] }); } for (const q of way.slice(1, -1)) { const m = rideAt(rise, q.s)[2], l = Math.hypot(1, m); path.push({ a: q.a, y: q.y + high, up: [-m / l, 1 / l] }); } for (let i = 0; i <= 9; i++) { const q = Math.PI / 2 + ((Math.PI + 0.35) * i) / 9; path.push({ a: run + turnAt - r * Math.cos(q), y: rise + lift + yc + r * Math.sin(q), up: [-Math.cos(q), Math.sin(q)] }); }
    const ring: [number, number][] = [[0.026, 0.017], [-0.026, 0.017], [-0.041, 0.002], [-0.036, -0.014], [0.036, -0.014], [0.041, 0.002]]; let far = 0;
    for (let i = 0; i + 1 < path.length; i++) { const p = path[i]!, q = path[i + 1]!, l = Math.hypot(q.a - p.a, q.y - p.y), at = (e: typeof p, [x, h]: [number, number]): P3 => [side * G + x, e.y + e.up[1] * h, -(e.a + e.up[0] * h)], to = (e: typeof p, [x, h]: [number, number]): P3 => unit([x * 0.6, e.up[1] * h * 2.4, -e.up[0] * h * 2.4]); for (let k = 0; k < 6; k++) { const c = ring[k]!, d = ring[(k + 1) % 6]!; out.push({ of: 'rubber', p: [at(p, c), at(q, c), at(q, d), at(p, d)], n: [to(p, c), to(q, c), to(q, d), to(p, d)], uv: [[far, k], [far + l, k], [far + l, k + 1], [far, k + 1]] }); } far += l; }
    // the glass inside the turn, and a slim post at every joint of the panes
    for (const [mid, up, k] of [[-turnAt, 0, -1], [run + turnAt, rise, 1]] as const) for (let i = 0; i < 6; i++) { const e = (j: number): P3 => { const q = -Math.PI / 2 + (Math.PI * j) / 6; return [side * G, up + lift + Math.max(0.2, yc + (r - 0.03) * Math.sin(q)), -(mid + k * (r - 0.03) * Math.cos(q))]; }, c: P3 = [side * G, up + lift + yc, -mid]; put('glass', c, e(i), e(i + 1), c); }
    const n = Math.max(2, Math.round(L / 1.55)); for (let i = 0; i <= n; i++) { const [a, y] = rideAt(rise, (L * i) / n), x = side * G, w = 0.014, d = 0.02, y0 = y + lift + 0.19, y1 = y + lift + high - 0.03, c = (sx: number, sa: number, yy: number): P3 => [x + sx * w, yy, -(a + sa * d)]; put('steel', c(-1, -1, y0), c(1, -1, y0), c(1, -1, y1), c(-1, -1, y1)); put('steel', c(1, 1, y0), c(-1, 1, y0), c(-1, 1, y1), c(1, 1, y1)); put('steel', c(1, -1, y0), c(1, 1, y0), c(1, 1, y1), c(1, -1, y1)); put('steel', c(-1, 1, y0), c(-1, -1, y0), c(-1, -1, y1), c(-1, 1, y1)); }
  }
  for (let i = 0; i + 1 < way.length; i++) { const p = way[i]!, q = way[i + 1]!; put('clad', [O, p.y - deep, -p.a], [-O, p.y - deep, -p.a], [-O, q.y - deep, -q.a], [O, q.y - deep, -q.a], [[p.s, 0], [p.s, 1], [q.s, 1], [q.s, 0]]); }
  // landing plates and the combs, whose teeth slope down into the grooves of the steps
  for (const end of [0, 1]) {
    const y = end ? rise : 0, at = (d: number): number => (end ? -(run + d) : d), q = (of: RideStuff, x: number, d0: number, y0: number, d1: number, y1: number): void => { const A: P3 = [-x, y + y0, at(d0)], B: P3 = [x, y + y0, at(d0)], C: P3 = [x, y + y1, at(d1)], D: P3 = [-x, y + y1, at(d1)]; if (end) put(of, A, B, C, D, [[-x, d0], [x, d0], [x, d1], [-x, d1]]); else put(of, B, A, D, C, [[x, d0], [-x, d0], [-x, d1], [x, d1]]); };
    q('comb', half, -0.02, lift + 0.004, 0.17, lift + 0.012); q('plate', half, 0.17, lift + 0.012, newel + 0.05, lift + 0.012); q('plate', O, newel + 0.05, lift + 0.012, plate, lift + 0.012); q('plate', O, plate, lift + 0.012, plate + 0.05, 0.001);
  }
  return out;
}
/** Three faces of a step whose edge is at s: what one stands on, and its front, a little hollow. */
export function stepFaces(rise: number, s: number): RideFace[] {
  const { half: h, pitch, lift } = RIDE, [a, y0] = rideAt(rise, s), y = y0 + lift, f = (a0: number, b0: number, a1: number, b1: number, v0: number, v1: number): RideFace => { const p: RideFace['p'] = [[-h, b0, -a0], [h, b0, -a0], [h, b1, -a1], [-h, b1, -a1]], n = normal(...(p.slice(0, 3) as [P3, P3, P3])); return { of: 'step', p, n: [n, n, n, n], uv: [[-h, v0], [h, v0], [h, v1], [-h, v1]] }; };
  return [f(a, y, a + pitch, y, 0, pitch), f(a + 0.022, y - 0.12, a, y, -0.12, 0), f(a + 0.03, y - 0.215, a + 0.022, y - 0.12, -0.215, -0.12)];
}
