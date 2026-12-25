/**
 * Jarvis Street Baptist Church, 1874-75 by Langley, Langley & Burke: mottled brownstone trimmed with yellow sandstone, almost square, with five gables, an apse in the east and the tower
 * set diagonally on the corner of Jarvis and Gerrard Streets. Its eight-sided copper spire is a true copy of the first one, which burnt in 1938.
 * Model axes: x east, z south, origin in the middle. Plan, valleys, ridge, tower and vestibules come from the City's survey, storeys and spire from a photograph (docs/credits/landmarks.md).
 */
import { Geo, m4, type V3 } from '../../core/geo.ts';
import { CH, buttress, chevron, coping, corbels, door, facet, gabled, knob, oct, pierced, plinth, rose, spire, win, type Dress, type Hole } from './church-kit.ts';
import { D2R, Face, ccw, clean, lookFrom, rect, ringRect, shift, slab, text } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = 868, OZ = -1336;
const T: Dress = { wall: CH.rubble, trim: CH.honeystone, roof: CH.slate, metal: CH.honeystone, frame: CH.stone };
/** Eave and ridge; the tower: middle, half width, top of its walls. */
const EAVE = 12.6, RIDGE = 19.5, TX = -19.36, TZ = 11.25, H = 2.74, TOP = 25.35;

/** Roof planes and the flat middle, out of the survey (world metres); 1 = on the ridge, 0 = on the eave. */
const ROOF: readonly (readonly (readonly [number, number, 0 | 1])[])[] = [
  [[854.8, -1321.3, 0], [854.8, -1322.8, 0], [859.7, -1329, 1], [859.7, -1321.4, 1]], [[859.7, -1321.4, 1], [859.7, -1329, 1], [865.1, -1321.8, 0], [865.1, -1321.4, 0]],
  [[865.1, -1321.8, 0], [859.7, -1329, 1], [877.4, -1329.2, 1], [872.7, -1321.8, 0]], [[872.7, -1321.8, 0], [877.4, -1329.2, 1], [877.5, -1321.2, 1], [872.7, -1321.2, 0]],
  [[877.5, -1321.2, 1], [877.4, -1335.9, 1], [882.7, -1327.7, 0], [882.7, -1321.3, 0]], [[882.7, -1327.7, 0], [877.4, -1335.9, 1], [884, -1335.9, 1], [888.8, -1327.7, 0]],
  [[888.8, -1327.7, 0], [884, -1335.9, 1], [892.3, -1331.2, 0]], [[892.3, -1331.2, 0], [884, -1335.9, 1], [892.3, -1340.9, 0]], [[892.3, -1340.9, 0], [884, -1335.9, 1], [888.7, -1344.2, 0]],
  [[888.7, -1344.2, 0], [884, -1335.9, 1], [877.4, -1335.9, 1], [882.6, -1344.2, 0]], [[882.6, -1344.2, 0], [877.4, -1335.9, 1], [877.4, -1350.3, 1], [882.6, -1350.3, 0]],
  [[877.4, -1350.3, 1], [877.4, -1342.5, 1], [871.7, -1349.5, 0], [871.7, -1350.2, 0]], [[871.7, -1349.5, 0], [877.4, -1342.5, 1], [859.9, -1342.7, 1], [864.8, -1349.4, 0]],
  [[864.8, -1349.4, 0], [859.9, -1342.7, 1], [859.9, -1350.3, 1], [864.8, -1350.4, 0]], [[859.9, -1350.3, 1], [859.9, -1342.7, 1], [854.7, -1348.7, 0], [854.6, -1350.3, 0]],
  [[854.7, -1348.7, 0], [859.9, -1342.7, 1], [856.7, -1342, 1], [853.3, -1348.2, 0]], [[853.3, -1348.2, 0], [856.7, -1342, 1], [855.1, -1340.8, 1], [848, -1343.5, 0]],
  [[848, -1343.5, 0], [855.1, -1340.8, 1], [853, -1336, 1], [846.9, -1341, 0]], [[853, -1336, 1], [845, -1335.9, 1], [845, -1341, 0], [846.9, -1341, 0]],
  [[845, -1335.9, 1], [853, -1336, 1], [847, -1330.8, 0], [845.1, -1330.8, 0]], [[847, -1330.8, 0], [853, -1336, 1], [853.7, -1332.8, 1], [848.6, -1328.6, 0]],
  [[848.6, -1328.6, 0], [853.7, -1332.8, 1], [856.5, -1329.8, 1], [852.5, -1324.8, 0]], [[852.5, -1324.8, 0], [856.5, -1329.8, 1], [859.7, -1329, 1], [854.8, -1322.8, 0]],
];
const FLAT = [859.7, -1329, 856.5, -1329.8, 853.7, -1332.8, 853, -1336, 855.1, -1340.8, 856.7, -1342, 859.9, -1342.7, 877.4, -1342.5, 877.4, -1329.2];

function build(hi: boolean): Geo {
  const g = new Geo(), wall = (f: Face, holes: Hole[] = [], h = EAVE): void => { pierced(g, f, hi, T, rect(0, 0, f.len, h), holes); if (!hi) return; plinth(g, f, 0, f.len, 1.5, CH.stone, 0.12); if (h === EAVE) corbels(g, f, 0, f.len, h - 0.35, 0.7, CH.honeystone, { h: 0.35 }); };
  const row = (c: number, n: number, w: number, step: number, v0: number, vs: number): Hole[] => Array.from({ length: n }, (_, i) => win(c + (i - (n - 1) / 2) * step, w, v0, vs, { k: 0.8, bars: 0, label: 0, depth: 0.25, sill: false }));
  /** A gable with its great window, a slit in the point, kneelers, coping and finial. */
  const gable = (f: Face, extra: Hole[]): void => {
    const c = f.len / 2; pierced(g, f, hi, T, gabled(0, f.len, 0, EAVE + 0.3, RIDGE + 0.7), [win(c, 3.7, 7.2, 10.2, { k: 0.95, lights: 4, head: 'wheel', depth: 0.45, label: 0.42, bars: 3, glass: CH.amber }), win(c, 0.34, 15.7, 17, { k: 1.2, label: 0, bars: 0, sill: false, fill: 'blind' }), ...extra]); const b = f.back(-0.62); g.use(CH.rubble); g.quad(b.p(0, EAVE - 0.4), b.p(f.len, EAVE - 0.4), b.p(f.len, EAVE + 0.3), b.p(0, EAVE + 0.3)); g.face3(b.p(0, EAVE + 0.3), b.p(f.len, EAVE + 0.3), b.p(c, RIDGE + 0.7));
    coping(g, f, -0.12, EAVE + 0.2, c, RIDGE + 0.82, f.len + 0.12, CH.soot, { w: 0.62, t: 0.22 }); for (const u of [0.55, f.len - 0.55]) buttress(g, f, u - 0.55, u + 0.55, 0, [{ y: 5.6, p: 0.95, slope: 0.5 }, { y: 11.4, p: 0.6, slope: 0.6 }], T, hi); if (!hi) return;
    plinth(g, f, 0, f.len, 1.5, CH.stone, 0.12); g.use(CH.honeystone); slab(g, f, 1.1, 6.6, f.len - 1.1, 6.8, 0, 0.12); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const u = c + s * (0.75 + i * 0.75), v = RIDGE + 0.35 - (0.75 + i * 0.75) * 1.42; slab(g, f, u - 0.14, v - 0.55, u + 0.14, v - 0.1, 0, 0.11, 't'); } g.use(CH.soot); const p = f.p(c, 0, -0.2); knob(g, p[0], p[2], RIDGE + 0.9, 1.5); };
  const low = (c: number): Hole[] => [...row(c, 6, 0.5, 0.78, 3.5, 5.5), ...row(c, 2, 0.7, 2.2, 0.4, 1.05)];
  // the west front on Jarvis Street: great window over two gabled porches
  const west = Face.from(-23, -5, -23, 5.2); gable(west, row(5.1, 1, 0.5, 0, 3.4, 5.4));
  for (const s of [-1, 1]) porch(g, hi, west, 5.1 + s * 2.35, 3.9, 0.9, 1.75, 3.5, 7.6);
  // south and north: two gables each, the wall between them; on Gerrard Street with a door
  gable(Face.from(-13.2, 14.7, -2.9, 14.7), low(5.15)); gable(Face.from(4.7, 14.8, 14.7, 14.8), low(5)); gable(Face.from(-3.2, -14.3, -13.4, -14.3), low(5.1)); gable(Face.from(14.6, -14.3, 3.7, -14.3), low(5.45));
  const mid = Face.from(-2.9, 14.2, 4.7, 14.2); wall(mid, [...row(1.3, 1, 0.55, 0, 6, 8.6), win(5, 0.55, 6, 8.6, { k: 0.8, bars: 0, label: 0.12, sill: false })]); porch(g, hi, mid, 3.3, 3.3, 0.8, 1.5, 3.3, 7.2);
  wall(Face.from(3.7, -13.4, -3.2, -13.4), row(3.45, 2, 0.6, 1.8, 5, 8.4)); for (const [x, z0, z1] of [[-2.9, 14.7, 14.2], [-13.2, 13.2, 14.7]] as const) wall(z0 > z1 ? Face.from(x, z0, x, z1) : Face.from(x, z0, x, z1)); wall(Face.from(4.7, 14.2, 4.7, 14.8)); wall(Face.from(14.7, 14.8, 14.7, 8.3), row(3.2, 2, 0.6, 1.8, 5, 8.4)); wall(Face.from(14.6, -8.2, 14.6, -14.3)); wall(Face.from(3.7, -14.3, 3.7, -13.4)); wall(Face.from(-3.2, -13.4, -3.2, -14.3)); wall(Face.from(-13.4, -14.3, -13.4, -12.7));
  // apse, and what of the round corner behind the tower shows above the vestibules
  for (const [a, b, c, d] of [[14.7, 8.3, 20.8, 8.3], [20.8, 8.3, 24.3, 4.8], [24.3, 4.8, 24.3, -4.9], [24.3, -4.9, 20.7, -8.2], [20.7, -8.2, 14.6, -8.2]] as const) { const f = Face.from(a, b, c, d); wall(f, [win(f.len / 2, 0.8, 5, 8.8, { k: 0.9, bars: 1, label: 0.14 })]); }
  for (const [a, b, c, d] of [[-23, 5.2, -21, 5.2], [-21, 5.2, -19.4, 7.4], [-15.5, 11.2, -13.2, 13.2], [-13.4, -12.7, -14.7, -12.2], [-14.7, -12.2, -20, -7.5], [-20, -7.5, -21.1, -5], [-21.1, -5, -23, -5]] as const) { const f = Face.from(a, b, c, d); pierced(g, f, hi, T, rect(0, 0, f.len, EAVE), []); }
  for (const p of ROOF) { g.use(CH.slate); const q = p.map(([x, z, r]): V3 => [x - OX, r ? RIDGE : EAVE, z - OZ]); if (q.length === 3) facet(g, null, q[0]!, q[1]!, q[2]!); else { facet(g, null, q[0]!, q[1]!, q[2]!); facet(g, null, q[0]!, q[2]!, q[3]!); } }
  g.use(CH.lead); const m: V3 = [868 - OX, RIDGE + 0.02, 0]; for (let i = 0; i < FLAT.length; i += 2) { const j = (i + 2) % FLAT.length; facet(g, null, m, [FLAT[i]! - OX, RIDGE, FLAT[i + 1]! - OZ], [FLAT[j]! - OX, RIDGE, FLAT[j + 1]! - OZ]); }
  // low vestibules on both sides of the tower and of the pavilion in the north-west, each with a lean-to roof
  for (const [a, b, c, d, bx, bz, ex, ez, name] of [[-22.8, 5.2, -22.7, 10.8, -21, 5.2, -19.4, 7.4, 1], [-18.9, 14.7, -13.2, 14.7, -15.5, 11.2, -13.2, 13.2, 0], [-22.9, -10.1, -22.9, -5, -20, -7.5, -21.1, -5, 0], [-13.4, -14.3, -18.5, -14.2, -13.4, -12.7, -16, -11.7, 0]] as const) {
    const f = Face.from(a, b, c, d), h = 8.7; pierced(g, f, hi, T, rect(0, 0, f.len, h), row(f.len * (name ? 0.42 : 0.5), 2, 0.7, 1.5, 4.2 - 0.4, 5.9)); if (hi) { plinth(g, f, 0, f.len, 1.5, CH.stone, 0.12); g.use(CH.copper); slab(g, f, 0, h - 0.18, f.len, h + 0.04, 0, 0.2); } g.use(CH.slate); const P = f.p(0, h, 0.15), Q = f.p(f.len, h, 0.15); facet(g, null, P, Q, [ex, 9.9, ez], [bx, 9.9, bz]); facet(g, null, P, Q, [bx, 9.9, bz], [ex, 9.9, ez]);
    if (hi && name) { g.use(CH.soot); slab(g, f, 0.1, 7.85, f.len - 0.6, 8.4, 0, 0.05); g.use(CH.amber); text(g, f, 'Jarvis Street Baptist Church', f.len / 2 - 0.25, 7.98, 0.27, { center: true, d: 0.06, weight: 0.13, track: 0.12, sx: 0.8 }); }
  }
  g.append(tower(hi), m4.mul(m4.translate(TX, 0, TZ), m4.rotY(-45 * D2R))); g.append(pavilion(hi), m4.mul(m4.translate(-19.7, 0, -11.2), m4.rotY(-135 * D2R))); return clean(g);
}

/** Gabled frontispiece with a doorway in it, standing out from a wall; the steps are in front of it. */
function porch(g: Geo, hi: boolean, f: Face, c: number, w: number, out: number, dw: number, vs: number, tip: number, orders = 1, sill = 1.14): void {
  const q = f.sub(0, f.len, 0, out), a = c - w / 2, b = c + w / 2, eave = tip - w * 0.78; pierced(g, q, hi, T, [[a, 0], [b, 0], [b, eave], [c, tip], [a, eave]], [door(c, dw, vs, { orders, sill, k: 0.72, label: 0.24, tread: 0.3, panes: false })]); g.use(CH.rubble); g.quad(f.p(a, 0, 0), q.p(a, 0, 0), q.p(a, eave, 0), f.p(a, eave, 0)); g.quad(q.p(b, 0, 0), f.p(b, 0, 0), f.p(b, eave, 0), q.p(b, eave, 0)); g.use(CH.soot); for (const u of [a, b]) facet(g, null, f.p(u, eave, 0), f.p(u, eave, out - 0.05), f.p(c, tip, out - 0.05), f.p(c, tip, 0)); coping(g, q, a - 0.12, eave - 0.12, c, tip + 0.12, b + 0.12, CH.soot, { w: 0.4, t: 0.2, d: 0.1 }); if (!hi) return;
  g.use(CH.porphyry); for (const s of [-1, 1]) { const p = q.p(c + s * (dw / 2 + 0.36), 0, 0.02); g.cylinder([p[0], sill, p[2]], [p[0], vs - 0.1, p[2]], 0.1, 0.1, 6, false); } pierced(g, q.sub(0, q.len, 0, 0.02), true, T, [], [rose(c, tip - w * 0.36, 0.3, { spokes: 0, depth: 0, ring: 0.12, glass: CH.soot })]); g.use(CH.soot); const p = q.p(c, 0, -0.15); knob(g, p[0], p[2], tip + 0.1, 1);
}

/** The tower in axes of its own, its front to the south: the corner doorway, two lancets, belfry, copper spire with corner pinnacles. */
function tower(hi: boolean): Geo {
  const g = new Geo(); for (const f of Face.ring(ringRect(-H, -H, H, H))) {
    const front = f.nz > 0.5, back = f.nz < -0.5, c = H, v0 = back ? 11 : 0; pierced(g, f, hi, T, rect(0, v0, f.len, TOP), [win(c, 1.5, 18.2, 22.4, { k: 0.95, fill: 'louvres', label: 0.34, depth: 0.4 }), ...(back ? [] : [-0.82, 0.82].map((d) => win(c + d, 0.5, 11, 14.8, { k: 1.1, bars: 1, label: 0.2, depth: 0.3 })))]);
    for (const u of [0.55, f.len - 0.55]) buttress(g, f, u - 0.55, u + 0.55, v0, back ? [{ y: 22, p: 0.4, gable: 1 }] : [{ y: 6.6, p: 1.05, slope: 0.6 }, { y: 14, p: 0.75, gable: 1.1 }, { y: 21.6, p: 0.42, gable: 1 }], T, hi);
    if (hi) { g.use(CH.soot); slab(g, f, 0, 17.3, f.len, 17.65, 0, 0.16); corbels(g, f, 0, f.len, TOP - 0.45, 0.5, CH.honeystone, { arched: true, h: 0.5, d: 0.16 }); chevron(g, f, c, 2.5, 23.2, 24.6, 0.12, 0.1, CH.honeystone); }
    if (front) porch(g, hi, f, c, 4.3, 1.15, 2.1, 4.3, 10.4, 2, 1.31);
  }
  g.use(CH.soot); for (const f of Face.ring(ringRect(-H - 0.2, -H - 0.2, H + 0.2, H + 0.2))) slab(g, f, 0, TOP, f.len, TOP + 0.35, -0.6, 0, 'lr'); g.use(CH.copper); g.quad([-H, TOP + 0.33, -H], [-H, TOP + 0.33, H], [H, TOP + 0.33, H], [H, TOP + 0.33, -H]);
  spire(g, hi, { x: 0, z: 0, a: 2.45, y0: TOP + 0.3, y1: 41, mat: CH.copper, trim: CH.copper, rings: [33.6], crockets: 1.1, lucarnes: [[TOP + 0.5, 1.1, 2.5, 1.6]], broach: [H, 1.6], cross: 1.7 });
  for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = i * 2.42, z = j * 2.42; g.use(CH.rubble); oct(g, x, z, [[0.36, TOP + 0.3], [0.36, 28.1]]); g.use(CH.copper); oct(g, x, z, hi ? [[0.36, 28.1], [0.48, 28.3], [0.36, 28.6], [0.01, 31.6]] : [[0.4, 28.1], [0.01, 31.6]]); if (hi) knob(g, x, z, 31.2, 0.7); }
  return g;
}
/** The low twin of the tower on the north-west corner, under a hipped roof, with a doorway like the tower's. */
function pavilion(hi: boolean): Geo {
  const g = new Geo(), h = 2.7, e = 11.6; for (const f of Face.ring(ringRect(-h, -h, h, h))) { const front = f.nz > 0.5, back = f.nz < -0.5; pierced(g, f, hi, T, rect(0, back ? 7 : 0, f.len, e), back ? [] : [-0.8, 0.8].map((d) => win(h + d, 0.5, 8.2, 10, { k: 1, bars: 0, label: 0.14, depth: 0.25 }))); if (back) continue; for (const u of [0.45, f.len - 0.45]) buttress(g, f, u - 0.45, u + 0.45, 0, [{ y: 5.6, p: 0.8, slope: 0.5 }, { y: 10, p: 0.45, slope: 0.5 }], T, hi); if (hi) corbels(g, f, 0, f.len, e - 0.3, 0.6, CH.honeystone, { h: 0.35 }); if (front) porch(g, hi, f, h, 3.6, 0.9, 1.6, 3.6, 7.8, 1); }
  g.use(CH.slate); const y = e - 0.1, o = h + 0.16, P: V3[] = [[-o, y, -o], [-o, y, o], [o, y, o], [o, y, -o]]; for (let i = 0; i < 4; i++) facet(g, null, P[i]!, P[(i + 1) % 4]!, [0, 16.4, 0]); if (hi) { g.use(CH.iron); g.cylinder([0, 16.3, 0], [0, 17.8, 0], 0.05, 0.02, 4, false); } return g;
}

const W = (r: number[]): number[] => ccw(r), diamond = (x: number, z: number, h: number, front = 0, w = 0, way: readonly [number, number] = [-1, 1]): number[] => { const s = Math.SQRT1_2, [a, b] = way, P = (u: number, d: number): number[] => [OX + x + s * (a * d + b * u), OZ + z + s * (b * d - a * u)]; return W(front ? [...P(-w, h - 0.2), ...P(-w, h + front), ...P(w, h + front), ...P(w, h - 0.2)] : [...P(-h, -h), ...P(h, -h), ...P(h, h), ...P(-h, h)]); };
export const jarvisBaptist: LandmarkDef = {
  id: 'jarvis-baptist', name: 'Jarvis Street Baptist Church', x: OX, z: OZ, yaw: 0,
  blurb: 'Brownstone Gothic of 1875 by Langley, Langley & Burke with one of the first amphitheatre-shaped church halls in Canada. After the fire of 1938 the copper spire was rebuilt as it had been.',
  clear: [W([843.5, -1352, 843.5, -1319.5, 893, -1319.5, 893, -1352])], view: lookFrom(826, -1300, 850, -1326),
  build: () => ({
    geo: build(true), far: build(false),
    solid: [W([845, -1341, 845, -1330.8, 847, -1330.8, 854.8, -1321.3, 865.1, -1321.3, 865.1, -1321.8, 872.7, -1321.8, 872.7, -1321.2, 882.7, -1321.2, 882.7, -1327.7, 888.8, -1327.7, 892.3, -1331.2, 892.3, -1340.9, 888.7, -1344.2, 882.6, -1344.2, 882.6, -1350.3, 854.6, -1350.3, 847, -1341]), W([845.2, -1331, 845.3, -1325.2, 850, -1325.5, 849.1, -1321.3, 855, -1321.3, 855, -1330]), W([845.1, -1346.1, 845.1, -1340, 855, -1340, 855, -1350.3, 849.5, -1350.3, 850, -1346]), diamond(TX, TZ, H), diamond(-19.7, -11.2, 2.7, 0, 0, [-1, -1])],
    lights: [{ pos: [TX - 3.4, 4.4, TZ + 3.4], color: [1, 0.78, 0.5], intensity: 16, range: 11 }, { pos: [-25, 4, 0], color: [1, 0.78, 0.5], intensity: 12, range: 9 }],
  }),
};
