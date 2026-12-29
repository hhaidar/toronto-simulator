/**
 * STACKT market, the ground and what is fixed to it: asphalt, the concrete lane, artificial lawns, the sunken yard with its broad steps, cages of stone along the path in the west, the
 * chequered court, the ball court, the deck of scaffolding over the kitchens, the frames with sails over the beer garden, the lookout in the horseshoe, walls and railings.
 */
import { Geo, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { beam, Face, rail, ringRect, sheet, slab, steps } from './kit.ts';
import { L } from './mats.ts';
import { ART } from './stackt-art.ts';
import { BEAM, PLAIN } from './stackt-box.ts';
import { DECK, G, HALL, KIOSK, LOOK, LOW, low, SOUTH_WALL, STEPS, terrace } from './stackt-plan.ts';

export const TAR = defineMaterial('lm.st.tar', { color: [0.34, 0.335, 0.325], rough: 0.93, tex: 'asphalt_worn' }), LANE = defineMaterial('lm.st.lane', { color: [0.56, 0.55, 0.52], rough: 0.9, tex: 'concrete' }), TURF = defineMaterial('lm.st.turf', { color: [0.19, 0.255, 0.125], rough: 1, tex: 'grass' }), PAVERS = defineMaterial('lm.st.pavers', { color: [0.36, 0.355, 0.35], rough: 0.92, tex: 'pavers_granite' }), MULCH = defineMaterial('lm.st.mulch', { color: [0.3, 0.15, 0.1], rough: 1, tex: 'soil' });
export const WALL = defineMaterial('lm.st.wall', { color: [0.6, 0.6, 0.57], rough: 0.92, tex: 'concrete_wall' }), STONES = defineMaterial('lm.st.stones', { color: [0.5, 0.5, 0.49], rough: 1, tex: 'ballast' }), WIRE = defineMaterial('lm.st.wire', { color: [0.6, 0.61, 0.61], rough: 0.5, metal: 0.7 }), LINE = defineMaterial('lm.stackt.line', { color: [0.8, 0.8, 0.77], rough: 0.8 });
export const WOOD = defineMaterial('lm.st.wood', { color: [0.47, 0.35, 0.24], rough: 0.95, tex: 'wood_planks' }), PALE = defineMaterial('lm.st.pale', { color: [0.68, 0.58, 0.43], rough: 0.85, tex: 'wood_planks' }), TUBE = defineMaterial('lm.st.tube', { color: [0.66, 0.67, 0.68], rough: 0.4, metal: 0.8 }), COUNTER = defineMaterial('lm.st.counter', { color: [0.62, 0.52, 0.38], rough: 0.6, tex: 'wood_planks', noSnow: true }), JADE = defineMaterial('lm.st.jade', { color: [0.15, 0.42, 0.27], rough: 0.55 }), SAIL = defineMaterial('lm.st.sail', { color: [0.8, 0.66, 0.45], rough: 0.95, translucent: 0.35 }), CHERRY = defineMaterial('lm.st.cherry', { color: [0.48, 0.1, 0.09], rough: 0.6 });

/** Levels of the thin sheets: asphalt, what lies on it, lines painted on that. */
const A = 0.162, B = 0.17, P = 0.176;
const flat = (g: Geo, m: number, y: number | ((x: number, z: number) => number), ...r: number[]): void => { g.use(m); g.cap(r, y); };
const R = (g: Geo, m: number, y: number, x0: number, z0: number, x1: number, z1: number): void => flat(g, m, y, ...ringRect(x0, z0, x1, z1));

function ground(g: Geo, hi: boolean): void {
  // asphalt under everything, in two pieces beside the sunken yard
  g.use(TAR); g.cap([-95.5, -14.4, -95.5, 18.5, -64.7, 21.7, -43.9, 23.9, -24.5, 27.5, -14.4, 29.3, -3, 32.1, -3, 16.45, 51.9, 16.45, 57.2, 16.45, 57.2, -18.4, 15.6, -18.4, 15.6, -27, -14.4, -27, -14.4, -11, -46.9, -11, -46.9, -14.4], A);
  R(g, LANE, B, -56, 12.42, 51.9, 16.42); R(g, LANE, B, 52.4, 12.42, 57.2, 21.7); flat(g, LANE, B, -56, 12.42, -66, 13.2, -72, 14, -72, 18.6, -66, 17.9, -56, 16.42);
  // lawns that need no rain: north lawn with its bed, the pocket park, horseshoe, the long one beside the railway
  R(g, TURF, B, -46.8, -24.6, -14.5, -11.1); R(g, MULCH, B, -46.8, -27, -14.5, -24.62); R(g, TURF, B, 16, -26.8, 52.2, -17.9); R(g, TURF, B, HALL.x0 - 12.45, 2.55, HALL.x0, 12.36);
  flat(g, TURF, B, -56, 16.44, -56, 22.85, -43.9, 23.9, -24.5, 27.5, -17.1, 28.8, -17.1, 16.44); flat(g, TURF, B, -15.7, 16.44, -15.7, 26.4, -3, 28.1, -3, 16.44); flat(g, PAVERS, B, -17, 16.44, -17, 28.85, -14.4, 29.3, -3, 32.1, -3, 28.2, -15.8, 26.5, -15.8, 16.44);
  // the sunken yard
  const y = (x: number): number => low(x); const s = 13; flat(g, TURF, y, -3, 16.45, -3, 28.1, 0.5, 28.1, 0.5, 19.4, s, 21.4, s, 16.45); flat(g, PAVERS, y, -3, 28.1, -3, 32.1, 11.5, 35.75, s, 36.1, s, 21.4, 0.5, 19.4, 0.5, 28.1);
  flat(g, TURF, LOW, s, 16.45, s, 20.6, 23.4, 22.4, 23.4, 16.45); flat(g, TAR, LOW, s, 20.6, s, 36.1, 25.2, 38.55, 49, 38.95, 51.9, 38, 51.9, 16.45, 23.4, 16.45, 23.4, 22.4);
  // its walls: along the lane, except where the steps are, at the street, and the site's wall towards the railway
  const top = G + 0.3, low0 = (x: number): number => low(x) - 0.05; g.use(WALL);
  const wall = (x0: number, x1: number): void => { const n = x0 < 13 ? 6 : 1; for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n; g.quad([a, low0(a), 16.7], [b, low0(b), 16.7], [b, top, 16.7], [a, top, 16.7]); } g.quad([x0, top, 16.7], [x1, top, 16.7], [x1, top, 16.45], [x0, top, 16.45]); g.quad([x1, G, 16.45], [x0, G, 16.45], [x0, top, 16.45], [x1, top, 16.45]); for (const [x, q] of [[x0, -1], [x1, 1]] as const) { const v: [V3, V3, V3, V3] = [[x, low0(x), 16.45], [x, low0(x), 16.7], [x, top, 16.7], [x, top, 16.45]]; if (q < 0) g.quad(...v); else g.quad(v[1], v[0], v[3], v[2]); } };
  wall(-3, STEPS.x0 - 0.1); wall(STEPS.x1 + 0.1, 51.9); g.quad([51.9, LOW, 38], [51.9, LOW, 16.45], [51.9, G + 0.02, 16.45], [51.9, G + 0.02, 38]);
  const n = SOUTH_WALL.length / 2; for (let i = 0; i + 1 < n; i++) { const a: V2 = [SOUTH_WALL[i * 2]!, SOUTH_WALL[i * 2 + 1]!], b: V2 = [SOUTH_WALL[i * 2 + 2]!, SOUTH_WALL[i * 2 + 3]!], f = Face.from(b[0], b[1], a[0], a[1]); /* inner face looks north */ const v0 = i > 4 ? LOW - 0.05 : G - 0.02, v1 = i > 4 ? 1.5 : 1.9; slab(g, f, -0.02, v0, f.len + 0.02, v1, -0.22, 0); g.quad(f.p(f.len, v0, -0.22), f.p(0, v0, -0.22), f.p(0, v1, -0.22), f.p(f.len, v1, -0.22)); }
  // steps
  g.use(LANE); { const f = Face.from(STEPS.x0, 16.45, STEPS.x1, 16.45); steps(g, f, 0, f.len, LOW, STEPS.n, (B - LOW) / STEPS.n, STEPS.tread, 0); if (hi) { g.use(BEAM); for (let i = 0; i < STEPS.n; i++) { const z = 16.45 + (STEPS.n - i) * STEPS.tread, v = LOW + (i + 1) * ((B - LOW) / STEPS.n) + 0.004; g.quad([STEPS.x0, v, z - 0.02], [STEPS.x1, v, z - 0.02], [STEPS.x1, v, z - 0.07], [STEPS.x0, v, z - 0.07]); } for (const x of [STEPS.x0 + 0.05, 30.05, STEPS.x1 - 0.05]) rail(g, [[x, B, 16.5], [x, LOW + 0.1, 16.45 + 5.4 * STEPS.tread]], 0.92, { every: 1.5, bars: 0, r: 0.022, metal: TUBE }); } }
  // railing on the low wall beside the lane
  for (const [a, b] of [[-3, STEPS.x0 - 0.1], [STEPS.x1 + 0.1, 47]] as const) if (hi) rail(g, [[a, top, 16.58], [b, top, 16.58]], 0.8, { every: 2, bars: 2, r: 0.018, metal: TUBE });
}

/** The west yard: raised lawns behind cages of stone, the chequered court, the painted yard before the clubhouse. */
function west(g: Geo, hi: boolean): void {
  const up = (x: number): number => terrace(x) + 0.004, Z0 = -8.6, S0 = (x: number): number => (x > -66 ? 12.42 + (-56 - x) * 0.078 : 13.2 + (-66 - x) * 0.133);
  flat(g, TURF, up, -56, Z0, -56, 12.4, -66, 12.6, -66, Z0); flat(g, TURF, up, -66, Z0, -66, 12.6, -70.6, 13.2, -70.6, Z0); g.use(WALL); for (const [a, b] of [[-56, -66], [-66, -70.6]] as const) g.quad([a, G, Z0], [b, G, Z0], [b, up(b), Z0], [a, up(a), Z0]);
  const cage = (path: V2[], h: (x: number) => number, w: number): void => { for (let i = 0; i + 1 < path.length; i++) { const [ax, az] = path[i]!, [bx, bz] = path[i + 1]!, f = Face.from(ax, az, bx, bz), n = Math.max(1, Math.round(f.len / (hi ? 1.5 : 6))); for (let k = 0; k < n; k++) { const u0 = (f.len * k) / n, u1 = (f.len * (k + 1)) / n, p = f.p(u0, 0), q = f.p(u1, 0), a = h(p[0]), b = h(q[0]); if (a < 0.06 && b < 0.06) continue; g.use(STONES); const F = (d: number, back: boolean): void => { const v: [V3, V3, V3, V3] = [f.p(u0, G, d), f.p(u1, G, d), f.p(u1, G + b, d), f.p(u0, G + a, d)]; if (back) g.quad(v[1], v[0], v[3], v[2]); else g.quad(...v); }; F(0, false); F(-w, true); g.quad(f.p(u0, G + a, 0), f.p(u1, G + b, 0), f.p(u1, G + b, -w), f.p(u0, G + a, -w)); if (k === n - 1) g.quad(f.p(u1, G, 0), f.p(u1, G, -w), f.p(u1, G + b, -w), f.p(u1, G + b, 0)); if (k === 0) g.quad(f.p(u0, G, -w), f.p(u0, G, 0), f.p(u0, G + a, 0), f.p(u0, G + a, -w)); if (hi) { g.use(WIRE); for (const v of [0.02, b - 0.01]) if (v > 0) beam(g, f.p(u0, G + Math.min(v, a), 0.006), f.p(u1, G + v, 0.006), 0.012, 0.012, [0, 1, 0], false); beam(g, f.p(u1 - 0.006, G, 0.006), f.p(u1 - 0.006, G + b, 0.006), 0.012, 0.012, [0, 0, 1], false); } } } };
  const H = (x: number): number => Math.min(0.72, terrace(x) - G + 0.16); cage([[-56, 12.6], [-66, 13.4], [-71.3, 14.1]].reverse() as V2[], H, 0.6); cage([[-72, 18.9], [-66, 18.1], [-56, 16.6]], H, 0.6); cage([[-71.3, 14.1], [-71.3, -8.6]].reverse() as V2[], H, 0.6);
  if (hi) for (const o of [13.1, 17.0]) { const z = (x: number): number => (x > -66 ? o + (-56 - x) * (o < 15 ? 0.08 : 0.15) : o + 0.8 + (o < 15 ? 0 : 0.7) + (-66 - x) * 0.13); rail(g, [[-55.6, G + H(-55.6), z(-55.6)], [-60, G + H(-60), z(-60)], [-66, G + H(-66), z(-66)], [-71, G + H(-71), z(-71)]], 0.92, { every: 2, bars: 1, r: 0.02, metal: TUBE }); }
  // court of red and white squares, 17.5 by 15 metres, a timber edge round it
  const C = { x0: -89.2, x1: -72.2, z0: -6.9, z1: 8.1 }, nx = 11, nz = 10, w = (C.x1 - C.x0) / nx, d = (C.z1 - C.z0) / nz; R(g, LINE, B, C.x0, C.z0, C.x1, C.z1); if (hi) { g.use(CHERRY); for (let i = 0; i < nx; i++) for (let k = i % 2; k < nz; k += 2) g.cap(ringRect(C.x0 + i * w, C.z0 + k * d, C.x0 + (i + 1) * w, C.z0 + (k + 1) * d), P); }
  g.use(PALE); for (const [x0, z0, x1, z1] of [[C.x0 - 0.14, C.z0 - 0.14, C.x1 + 0.14, C.z0], [C.x0 - 0.14, C.z1, -84, C.z1 + 0.14], [-77, C.z1, C.x1 + 0.14, C.z1 + 0.14], [C.x1, C.z0, C.x1 + 0.14, C.z1]] as const) g.box((x0 + x1) / 2, G + 0.2, (z0 + z1) / 2, x1 - x0, 0.4, z1 - z0, 'Y');
}

/** Ball court north of the courtyard. */
function ballCourt(g: Geo): void {
  g.use(LINE); const x0 = -0.4, x1 = 14.2, z0 = -26.5, z1 = -12.1, t = 0.05, bar = (a: number, b: number, c: number, d: number): void => { g.cap(ringRect(Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)), P - 0.006); };
  bar(x0, z0, x1, z0 + t); bar(x0, z1 - t, x1, z1); bar(x0, z0, x0 + t, z1); bar(x1 - t, z0, x1, z1); const m = (x0 + x1) / 2; for (const s of [-1, 1]) bar(m + s * 2.45, z0, m + s * 2.45 + t, z0 + 5.8); bar(m - 2.45, z0 + 5.75, m + 2.5, z0 + 5.8);
  for (let i = 0; i < 16; i++) { const p = (k: number, r: number): V2 => { const a = Math.PI * (k / 16); return [m + Math.cos(a) * r, z0 + 1.6 + Math.sin(a) * r]; }, [a, b, c, d] = [p(i, 6.75), p(i + 1, 6.75), p(i + 1, 6.7), p(i, 6.7)]; g.cap([...a, ...d, ...c, ...b], P - 0.006); }
}

/** Deck of scaffolding over the two kitchens, with its stairs: one looks from there over the beer garden and the railway. */
function deck(g: Geo, hi: boolean): void {
  const D = DECK, y = D.y, s = D.stair; g.use(PALE); g.box((D.x0 + D.x1) / 2, y - 0.03, (D.z0 + D.z1) / 2, D.x1 - D.x0, 0.06, D.z1 - D.z0);
  g.use(JADE); const posts: V2[] = []; for (const x of [D.x0 + 0.05, D.x1 - 0.05]) for (const z of [D.z0 + 0.05, (D.z0 + D.z1) / 2 + (x < 11 ? 1.2 : 0.35), D.z1 - 0.05]) posts.push([x, z]); for (const [x, z] of posts) g.cylinder([x, LOW, z], [x, y + 1.15, z], 0.03, 0.03, hi ? 6 : 4, false);
  for (const z of [D.z0 + 0.05, D.z1 - 0.05]) for (const v of [y - 0.16, y - 0.6]) beam(g, [D.x0, v, z], [D.x1, v, z], 0.05, 0.05, [0, 1, 0], false); for (const x of [D.x0 + 0.05, D.x1 - 0.05]) for (const v of [y - 0.16]) beam(g, [x, v, D.z0], [x, v, D.z1], 0.05, 0.05, [0, 1, 0], false);
  // steps of steel from the alley between the kitchens
  const n = 16, r = (y - low(s.x0)) / n, t = (s.x1 - s.x0) / n; g.use(BEAM); for (let i = 0; i < n; i++) { const x = s.x0 + i * t, v = low(s.x0) + (i + 1) * r; g.box(x + t / 2 + 0.01, v - 0.02, (s.z0 + s.z1) / 2, t + 0.03, 0.04, s.z1 - s.z0); if (hi) g.quad([x + 0.02, v - r + 0.02, s.z1], [x + 0.02, v - r + 0.02, s.z0], [x + 0.02, v - 0.04, s.z0], [x + 0.02, v - 0.04, s.z1]); }
  g.use(JADE); for (const z of [s.z0 - 0.03, s.z1 + 0.03]) beam(g, [s.x0 - 0.1, low(s.x0) + 0.02, z], [s.x1, y - 0.1, z], 0.05, 0.2);
  if (hi) { const h = 1.08, o = { every: 1.6, bars: 2, r: 0.02, metal: JADE }; rail(g, [[D.x0 + 0.05, y, s.z0 - 0.05], [D.x0 + 0.05, y, D.z0 + 0.05], [D.x1 - 0.05, y, D.z0 + 0.05], [D.x1 - 0.05, y, D.z1 - 0.05], [D.x0 + 0.05, y, D.z1 - 0.05], [D.x0 + 0.05, y, s.z1 + 0.05]], h, o); for (const z of [s.z0 - 0.03, s.z1 + 0.03]) rail(g, [[s.x0, low(s.x0) + r, z], [s.x1, y, z]], 0.95, { every: 1.3, bars: 1, r: 0.02, metal: JADE }); }
}

/** Lookout in the horseshoe: a platform with six steps up. */
function lookout(g: Geo, hi: boolean): void {
  const q = LOOK; g.use(BEAM); g.box((q.x0 + q.x1) / 2, (G + q.y) / 2 - 0.03, (q.z0 + q.z1) / 2, q.x1 - q.x0, q.y - G - 0.06, q.z1 - q.z0, 'yY'); g.use(WOOD); g.box((q.x0 + q.x1) / 2, q.y - 0.03, (q.z0 + q.z1) / 2, q.x1 - q.x0 + 0.06, 0.06, q.z1 - q.z0 + 0.06, 'y');
  const f = Face.from(q.x0, q.z1, q.x1, q.z1); g.use(WOOD); steps(g, f, 1.4, 3.4, B, 5, (q.y - B) / 6, 0.3, 0.03); if (!hi) return; const o = { every: 1.6, bars: 2, r: 0.022, metal: ART.coral };
  rail(g, [[q.x0 + 1.3, q.y, q.z1 - 0.04], [q.x0 + 0.04, q.y, q.z1 - 0.04], [q.x0 + 0.04, q.y, q.z0 + 0.04], [q.x1 - 0.04, q.y, q.z0 + 0.04], [q.x1 - 0.04, q.y, q.z1 - 0.04], [q.x0 + 3.5, q.y, q.z1 - 0.04]], 1.05, o);
}

/** Frames of scaffold tube with sails over the tables of the beer garden: corners, height of the frame, sails along the long side in how many rows. */
const FRAMES: readonly { ring: readonly V2[]; sails: number }[] = [{ ring: [[37.4, 17.9], [46.3, 19.55], [45.1, 26.4], [36.2, 24.75]], sails: 3 }, { ring: [[32, 28.4], [43.9, 30.9], [42.7, 37.2], [30.9, 34.9]], sails: 4 }];
function sails(g: Geo, hi: boolean): void {
  const y = LOW + 3.5; for (const { ring, sails: n } of FRAMES) {
    const [a, b, c, d] = ring as [V2, V2, V2, V2], P = (s: number, t: number, h: number): V3 => { const x = a[0] + (b[0] - a[0]) * s + (d[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * s + (d[1] - a[1]) * t; return [x, h, z]; }; void c;
    g.use(TUBE); for (const t of [0, 0.5, 1]) { for (let i = 0; i <= n; i += t === 0.5 ? n : 1) { const p = P(i / n, t, LOW); g.cylinder(p, [p[0], y, p[2]], 0.028, 0.028, hi ? 6 : 4, false); } beam(g, P(0, t, y), P(1, t, y), 0.05, 0.05, [0, 1, 0], false); if (hi) beam(g, P(0, t, y - 0.45), P(1, t, y - 0.45), 0.045, 0.045, [0, 1, 0], false); } for (let i = 0; i <= n; i++) beam(g, P(i / n, 0, y), P(i / n, 1, y), 0.05, 0.05, [0, 1, 0], false);
    g.use(SAIL); for (const row of [0, 0.5]) for (let i = 0; i < n; i++) { const N = hi ? 6 : 1, q = (u: number, v: number): V3 => { const bow = (w: number): number => 0.13 * (1 - (2 * w - 1) ** 2), uu = u + (0.5 - u) * 2 * bow(v) * Math.abs(2 * u - 1), vv = v + (0.5 - v) * 2 * bow(u) * Math.abs(2 * v - 1), sag = 0.32 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2); return P((i + 0.04 + 0.92 * uu) / n, row + 0.03 + 0.44 * vv, y - 0.06 - sag); }; if (!hi) { const low = (u: number, v: number): V3 => { const p = q(u, v); return [p[0], p[1] - 0.4, p[2]]; }; g.quad2(low(0, 1), low(1, 1), low(1, 0), low(0, 0)); continue; } // (the coarse one hangs lower: rays would find the fine one in its shadow)
      const id = (j: number, k: number): number => { const u = j / N, v = k / N, e = 0.02, n = v3.norm(v3.cross(v3.sub(q(u, Math.min(1, v + e)), q(u, Math.max(0, v - e))), v3.sub(q(Math.min(1, u + e), v), q(Math.max(0, u - e), v)))); return g.v(q(u, v), n[1] < 0 ? v3.scale(n, -1) : n, u * 3, v * 3); }, V = Array.from({ length: (N + 1) * (N + 1) }, (_, i) => id(Math.floor(i / (N + 1)), i % (N + 1))), at = (j: number, k: number): number => V[j * (N + 1) + k]!; for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) { g.tri(at(j, k + 1), at(j + 1, k + 1), at(j + 1, k)); g.tri(at(j, k + 1), at(j + 1, k), at(j, k)); } }
  }
}

/** Wooden booths of the courtyard: four posts, a lattice with leaves, a floor of its own. */
export const BOOTHS: readonly V2[] = [[0.2, 0.55], [-0.1, 8], [6.4, 0.55], [6.4, 8]];
function booths(g: Geo, hi: boolean): void {
  for (const [x, z] of BOOTHS) {
    g.use(WOOD); const h = 1.3; for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(x + s * h, 1.4, z + t * h, 0.13, 2.5, 0.13, 'yY'); for (const t of [-1, 1]) { g.box(x, 2.56, z + t * h, 2 * h + 0.7, 0.18, 0.06); g.box(x + t * h, 2.42, z, 0.06, 0.16, 2 * h + 0.3); }
    if (hi) for (let i = 0; i < 9; i++) g.box(x - h + 0.02 + i * 0.32, 2.7, z, 0.04, 0.09, 2 * h + 0.5, ''); else { g.use(WOOD); g.cap(ringRect(x - h, z - h, x + h, z + h), 2.7); g.cap(ringRect(x - h, z - h, x + h, z + h), 2.66, false); }
    g.use(x > 3 !== z > 3 ? TURF : WOOD); g.box(x, G + 0.03, z, 2 * h - 0.15, 0.06, 2 * h - 0.15, 'y');
  }
}

/** The kiosk at the lane, and the deck with its ramp before the hall of the makers. */
function lane(g: Geo, hi: boolean): void {
  const D = 0.235, x0 = HALL.x0 + 0.02, x1 = HALL.x1 - 0.02; g.use(WOOD); g.quad([x0, D, 13.35], [x1, D, 13.35], [x1, D, 12.26], [x0, D, 12.26]); g.use(BEAM); g.quad([x0, G, 13.35], [x1, G, 13.35], [x1, D, 13.35], [x0, D, 13.35]); if (hi) for (const [a, b] of [[x0 + 0.05, x0 + 2.6], [x1 - 2.6, x1 - 0.05]] as const) rail(g, [[a, D, 12.4], [a, D, 13.3], [b, D, 13.3]].slice(a < -20 ? 0 : 1).concat(a < -20 ? [] : [[b, D, 12.4]]) as V3[], 1, { every: 1.2, bars: 3, r: 0.018, metal: PLAIN.black });
}
function kiosk(g: Geo): void {
  const { x, z, hx, hz } = KIOSK, y = G; g.use(BOARDS); g.box(x, y + 0.61, z, 2 * hx, 0.98, 2 * hz, 'yY'); g.use(SCUFFED); g.box(x, y + 0.06, z, 2 * hx - 0.06, 0.12, 2 * hz - 0.06, 'yY'); g.use(COUNTER); g.box(x, y + 1.12, z, 2 * hx + 0.4, 0.045, 2 * hz + 0.4);
  g.use(BOARDS); for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(x + s * (hx - 0.05), y + 1.8, z + t * (hz - 0.05), 0.1, 1.32, 0.1, 'yY'); g.use(ROOFING); g.box(x, y + 2.54, z, 2 * hx + 0.34, 0.07, 2 * hz + 0.34); g.use(BOARDS); g.box(x, y + 2.35, z, 2 * hx + 0.02, 0.3, 2 * hz + 0.02, 'yY');
}
/** What is small on the stand, for whoever is near: middle of its foot at the origin. */
export function standPiece(): Geo {
  const g = new Geo(), { hx, hz } = KIOSK, x = 0, y = 0, z = 0;
  // four fronts: corner boards, a skirting that shoes have worn, panels framed with battens, an edge of steel under the counter, a cloth border under the roof
  for (const [a, b, c, d] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) {
    const f = Face.from(x + a * hx, z + b * hz, x + c * hx, z + d * hz, y), l = f.len, n = l > 2.6 ? 3 : 2; g.use(SCUFFED); slab(g, f, 0, 0.12, l, 0.3, 0, 0.014, 'lr'); g.use(TRIM); for (const u of [0, l - 0.09]) slab(g, f, u, 0.3, u + 0.09, 1.097, 0, 0.02, 'tb'); slab(g, f, 0.09, 1.02, l - 0.09, 1.097, 0, 0.018, 'tlr');
    for (let i = 0; i < n; i++) { const u0 = 0.09 + ((l - 0.18) * i) / n + 0.09, u1 = 0.09 + ((l - 0.18) * (i + 1)) / n - 0.09; for (const [p, q, r, s] of [[u0, 0.4, u1, 0.43], [u0, 0.9, u1, 0.93], [u0, 0.43, u0 + 0.03, 0.9], [u1 - 0.03, 0.43, u1, 0.9]] as const) slab(g, f, p, q, r, s, 0, 0.012); }
    g.use(TUBE); slab(g, f, -0.2, 1.085, l + 0.2, 1.143, 0.2, 0.206, 'lr'); g.use(TRIM); slab(g, f, 0, 2.2, l, 2.225, 0.01, 0.026); slab(g, f, 0, 2.47, l, 2.5, 0.01, 0.03);
    const N = Math.round(l / 0.2); for (let i = 0; i < N; i++) { const u0 = (l * i) / N, u1 = (l * (i + 1)) / N, m = (u0 + u1) / 2; g.use(i % 2 ? CLOTH_A : CLOTH_B); sheet(g, f, [[u0, 2.2], [u0, 2.06], [u0 + 0.05, 2.015], [m, 2.0], [u1 - 0.05, 2.015], [u1, 2.06], [u1, 2.2]], [], 0.028); }
  }
  // inside: a cabinet in the middle with taps and glasses, a till, crates under the roof, a menu on the post
  g.use(TRIM); g.box(x, y + 0.5, z, 1.5, 1, 0.5, 'y'); g.use(TUBE); g.box(x, y + 1.02, z, 1.56, 0.035, 0.56); g.cylinder([x - 0.45, y + 1.2, z], [x + 0.05, y + 1.2, z], 0.04, 0.04, 8); for (const u of [-0.4, 0]) g.cylinder([x + u, y + 1.03, z], [x + u, y + 1.2, z], 0.022, 0.022, 6, false); g.use(PLAIN.black); for (let i = 0; i < 4; i++) g.box(x - 0.4 + i * 0.13, y + 1.3, z + 0.03, 0.03, 0.14, 0.03); g.box(x + 0.95, y + 1.25, z + 0.95, 0.3, 0.02, 0.24); g.quad([x + 0.8, y + 1.26, z + 0.98], [x + 1.1, y + 1.26, z + 0.98], [x + 1.1, y + 1.46, z + 0.9], [x + 0.8, y + 1.46, z + 0.9]); g.box(x + 0.95, y + 1.19, z + 0.95, 0.06, 0.1, 0.06, 'yY');
  g.use(GLASSES); for (let i = 0; i < 10; i++) g.cylinder([x + 0.2 + (i % 5) * 0.1, y + 1.04, z - 0.12 + (i > 4 ? 0.12 : 0)], [x + 0.2 + (i % 5) * 0.1, y + 1.17, z - 0.12 + (i > 4 ? 0.12 : 0)], 0.03, 0.036, 6, 'top'); for (let i = 0; i < 7; i++) { g.use(i % 3 ? GLASSES : AMBERS); g.cylinder([x - 1.35 + i * 0.12, y + 1.145, z - 0.98], [x - 1.35 + i * 0.12, y + 1.4, z - 0.98], 0.034, 0.03, 6, 'top'); }
  g.use(PLAIN.black); g.box(x - 0.55, y + 1.72, z - hz + 0.06, 1.1, 0.62, 0.03); g.use(CLOTH_B); const m = Face.from(x, z - hz + 0.04, x - 1.1, z - hz + 0.04, y); for (let i = 0; i < 5; i++) { slab(g, m, 0.08, 1.92 - i * 0.1, 0.5 + 0.09 * ((i * 3) % 4), 1.945 - i * 0.1, 0.006, 0.01, 'lrtb'); slab(g, m, 0.93, 1.92 - i * 0.1, 1.03, 1.945 - i * 0.1, 0.006, 0.01, 'lrtb'); }
  g.use(LAMPS); for (const s of [-1, 1]) g.box(x + s * 0.7, y + 2.49, z, 0.08, 0.03, 1.6, 'Y');
  return g;
}
/** Painted boards with their joints and grain, the worn foot, battens; cloth in two quiet stripes. */
const board = (id: string, color: [number, number, number], rough = 0.78): number => defineMaterial(`lm.st.stand.${id}`, { color, rough, tex: 'wood_planks' }), BOARDS = board('boards', [0.5, 0.33, 0.15], 0.92), SCUFFED = board('scuffed', [0.27, 0.205, 0.14], 0.95), TRIM = board('trim', [0.42, 0.275, 0.13], 0.9);
const CLOTH_A = defineMaterial('lm.st.stand.cloth-a', { color: [0.55, 0.36, 0.14], rough: 0.95, translucent: 0.3 }), CLOTH_B = defineMaterial('lm.st.stand.cloth-b', { color: [0.78, 0.73, 0.62], rough: 0.95, translucent: 0.3 }), GLASSES = defineMaterial('lm.st.stand.glasses', { color: [0.55, 0.6, 0.58], rough: 0.12 }), AMBERS = defineMaterial('lm.st.stand.ambers', { color: [0.36, 0.19, 0.06], rough: 0.15 });
const ROOFING = defineMaterial('lm.st.roofing', { color: [0.42, 0.43, 0.43], rough: 0.8 }), LAMPS = defineMaterial('lm.st.lamps', { color: [0.85, 0.82, 0.74], rough: 0.4, emissive: [1, 0.85, 0.62], emit: 5, channel: Emit.Night, noSnow: true });

export function yard(g: Geo, hi: boolean): void { ground(g, hi); west(g, hi); if (hi) ballCourt(g); deck(g, hi); lookout(g, hi); sails(g, hi); booths(g, hi); lane(g, hi); kiosk(g); }
