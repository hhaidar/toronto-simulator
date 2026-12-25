/**
 * Rolling stock of the railway museum in Roundhouse Park, each vehicle in its own frame: x forward, y up from the top of the rails, z to the
 * right. Lengths, wheel spacing and colours are those of the real engines and cars; lettering is set in our own type, heralds are left out.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, beam, sheet, slab, v3 } from './kit.ts';
import { letters, type CutName } from './letters.ts';
import { GL, M } from './mats.ts';

const paint = (n: string, c: [number, number, number], rough = 0.45, metal = 0) => defineMaterial(`lm.rs.${n}`, { color: c, rough, metal });
const IRON = paint('iron', [0.042, 0.044, 0.048], 0.42), SMOKE = paint('smokebox', [0.13, 0.135, 0.14], 0.6), GRIME = paint('grime', [0.075, 0.07, 0.064], 0.85), DARK = paint('dark', [0.022, 0.022, 0.024], 0.9), WHITE = paint('white', [0.84, 0.84, 0.82], 0.5), GOLD = paint('gold', [0.78, 0.56, 0.16], 0.42), COAL = paint('coal', [0.03, 0.03, 0.032], 0.95), RED = paint('red', [0.52, 0.045, 0.035]), YELLOW = paint('yellow', [0.85, 0.6, 0.06]);
const TUSCAN = paint('tuscan', [0.215, 0.042, 0.036]), OLIVE = paint('olive', [0.105, 0.14, 0.065]), GREY = paint('grey', [0.36, 0.37, 0.37]), CREAM = paint('cream', [0.8, 0.72, 0.5]), GREEN = paint('green', [0.045, 0.13, 0.075]), GOWHITE = paint('go.white', [0.8, 0.815, 0.81], 0.4), GOGREEN = paint('go.green', [0.025, 0.31, 0.14]), ORANGE = paint('orange', [0.76, 0.33, 0.17], 0.6), NOSE = paint('nose', [0.56, 0.08, 0.045]), ROOF = paint('roof', [0.085, 0.087, 0.092], 0.75), ROD = paint('rod', [0.5, 0.5, 0.49], 0.35, 0.85);
const CLAD = defineMaterial('lm.rs.boxcar', { color: [0.31, 0.115, 0.075], rough: 0.85, tex: 'wood_planks' }), STAVE = defineMaterial('lm.rs.stave', { color: [0.3, 0.2, 0.135], rough: 0.88, tex: 'wood_planks' }), DECK = defineMaterial('lm.rs.deck', { color: [0.5, 0.42, 0.33], rough: 0.9, tex: 'wood_planks' });

type Along = (x: number) => number;
/** A working plane on each long side at z = ±w; the second argument turns a place along the car into the plane's u. */
const sides = (w: number, fn: (f: Face, X: Along, e: 1 | -1) => void): void => { fn(new Face([0, 0, w], 1, 0, 1), (x) => x, 1); fn(new Face([0, 0, -w], -1, 0, 1), (x) => -x, -1); };
/** The front (e = 1) or back at x; u runs from the middle to the reader's right. */
const tip = (x: number, e: 1 | -1): Face => new Face([x, 0, 0], 0, -e, 1);
const flat = (g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number): void => { g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)); };
const pane = (g: Geo, f: Face, X: Along, x0: number, x1: number, y0: number, y1: number, d = 0.012): void => { const a = X(x0), b = X(x1); flat(g, f, Math.min(a, b), y0, Math.max(a, b), y1, d); };
const sign = (g: Geo, f: Face, cut: CutName, t: string, u: number, v: number, h: number, mat: number, d = 0.02, tol = 0.05, track = 0.03): void => { letters(g, f, cut, t, u, v, h, { center: true, d, face: mat, tol, track }); };
/** Outline of a car body in (z, y): upright sides to `y1`, a round roof of height `up`. */
const arched = (w: number, y0: number, y1: number, up: number, n = 6): V2[] => [[-w, y0], [w, y0], ...Array.from({ length: n + 1 }, (_, i): V2 => { const t = (i / n) * Math.PI; return [Math.cos(t) * w, y1 + Math.sin(t) * up]; })];
/** Body of one outline (convex, counter-clockwise seen from behind) from x0 to x1; `roof` = material of everything above the sides. */
function hull(g: Geo, sec: V2[], x0: number, x1: number, body: number, roof = body, ends = true): void {
  const n = sec.length; for (let i = 0; i < n; i++) { const a = sec[i]!, b = sec[(i + 1) % n]!; g.use(i > 1 && i < n - 1 ? roof : body); g.quad([x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]], [[x0, a[1]], [x1, a[1]], [x1, b[1]], [x0, b[1]]]); }
  if (ends) { g.use(body); for (let i = 1; i < n - 1; i++) { const [a, b, c] = [sec[0]!, sec[i]!, sec[i + 1]!]; g.face3([x0, a[1], a[0]], [x0, b[1], b[0]], [x0, c[1], c[0]]); g.face3([x1, a[1], a[0]], [x1, c[1], c[0]], [x1, b[1], b[0]]); } }
}
const wheel = (g: Geo, x: number, r: number, e: number, n = 12): void => { g.cylinder([x, r, e * 0.69], [x, r, e * 0.83], r, r, n, 'top'); };
/** Truck with its side frames: wheels, equaliser bar, axle boxes, springs. */
function bogie(g: Geo, x: number, base: number, r = 0.46, axles = 2): void {
  const at = Array.from({ length: axles }, (_, i) => x + base * (i / (axles - 1) - 0.5)); g.use(GRIME); for (const a of at) for (const e of [1, -1]) wheel(g, a, r, e); g.use(DARK); g.box(x, r + 0.02, 0, base + r * 2.02, r * 1.92, 1.37, 'yY');
  g.use(IRON); for (const e of [1, -1]) { const z = e * 0.96, s = e > 0 ? 'z' : 'Z'; g.box(x, r + 0.12, z, base + 0.75, 0.2, 0.14, s); for (const a of at) g.box(a, r - 0.02, z + e * 0.05, 0.26, 0.3, 0.2, `${s}Y`); g.box(x, r - 0.12, z, axles > 2 ? 0.5 : 0.75, 0.3, 0.18, `${s}Y`); }
}
const coupler = (g: Geo, x: number, e: number): void => { g.use(GRIME); g.box(x + e * 0.24, 0.88, 0, 0.48, 0.26, 0.26, e > 0 ? 'x' : 'X'); };
/** Handrail along a side: posts and a bar. */
function rail(g: Geo, x0: number, x1: number, z: number, y: number, h: number, every = 1.7): void { const n = Math.max(1, Math.round((x1 - x0) / every)); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; g.quad2([x - 0.015, y, z], [x + 0.015, y, z], [x + 0.015, y + h, z], [x - 0.015, y + h, z]); } beam(g, [x0, y + h, z], [x1, y + h, z], 0.035, 0.035); }
const ring = (g: Geo, c: V3, e: number, r0: number, r1: number, n: number): void => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, p = (r: number, t: number): V3 => [c[0] + Math.cos(t) * r * e, c[1] + Math.sin(t) * r, c[2]]; g.quad(p(r0, a), p(r1, a), p(r1, b), p(r0, b)); } };
/** Lattice boom from a to b: four corner bars, zigzag between them. `w` = side at the foot, middle and tip. */
function lattice(g: Geo, a: V3, b: V3, w: [number, number, number], n: number): void {
  const d = v3.norm(v3.sub(b, a)), up = v3.norm(v3.cross([0, 0, 1], d)), at = (t: number, i: number, j: number): V3 => { const c = v3.lerp(a, b, t), s = (t < 0.5 ? w[0] + (w[1] - w[0]) * t * 2 : w[1] + (w[2] - w[1]) * (t * 2 - 1)) / 2; return [c[0] + up[0] * s * j, c[1] + up[1] * s * j, c[2] + s * i]; };
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) for (const [s, e] of [[0, 0.5], [0.5, 1]] as const) beam(g, at(s, i, j), at(e, i, j), 0.07, 0.07, [0, 1, 0], false);
  for (let k = 0; k < n; k++) { const s = k / n, e = (k + 1) / n, z = k % 2 ? 1 : -1; for (const [p, q] of [[at(s, 1, z), at(e, 1, -z)], [at(s, -1, z), at(e, -1, -z)], [at(s, z, 1), at(e, -z, 1)]] as [V3, V3][]) { const u = v3.scale(up, 0.03); g.quad2(v3.sub(p, u), v3.sub(q, u), v3.add(q, u), v3.add(p, u)); } }
}

/** Canadian National 6213, a 4-8-4 of 1942 with its Vanderbilt tender. The engine stands around x = 0, the tender behind it. */
function northern(g: Geo): void {
  const A = 3.2, pipe = (x0: number, x1: number, r0: number, r1: number, n = 18): void => { g.cylinder([x0, A, 0], [x1, A, 0], r0, r1, n, false); };
  g.use(IRON); g.box(0.6, 1.1, 0, 12.4, 0.34, 0.96); pipe(-1.8, 4.3, 1.17, 1.07); pipe(-5.3, -1.8, 1.19, 1.19); g.box(-3.55, 2.15, 0, 3.5, 1.9, 2.24, 'yY'); g.box(-3.6, 1.1, 0, 2.6, 0.5, 1.5); g.box(5.45, 1.85, 0, 1.1, 1, 1.7, 'yY');
  g.use(SMOKE); pipe(4.3, 6.5, 1.05, 1.05); g.disc([6.5, A, 0], [1, 0, 0], 1.05, 18); g.use(IRON); g.cylinder([6.5, A, 0], [6.6, A, 0], 0.78, 0.7, 16, 'top'); for (const [x, r] of [[4.3, 1.085], [1.2, 1.145], [-1.8, 1.21]] as const) pipe(x - 0.04, x + 0.04, r, r);
  // face: lamp, number, bell
  g.cylinder([6.6, A + 0.1, 0], [6.95, A + 0.1, 0], 0.2, 0.23, 12, false); g.use(WHITE); g.disc([6.93, A + 0.1, 0], [1, 0, 0], 0.21, 12); const nose = tip(6.62, 1); g.use(RED); slab(g, nose, -0.36, A - 0.52, 0.36, A - 0.26, 0, 0.03); sign(g, nose, 'narrow', '6213', 0, A - 0.475, 0.17, GOLD, 0.036, 0.05, 0.1); g.use(GOLD); g.lathe(4.75, 0, [[0.21, 4.34], [0.17, 4.42], [0.13, 4.6], [0.03, 4.66]], 9); g.use(IRON); g.quad2([4.75, 4.24, -0.26], [4.75, 4.24, 0.26], [4.75, 4.72, 0.26], [4.75, 4.72, -0.26]);
  g.lathe(5.5, 0, [[0.4, 4.16], [0.3, 4.26], [0.27, 4.5], [0.34, 4.62], [0.34, 4.66], [0.02, 4.6]], 12); g.lathe(0.9, 0, [[0.6, 4.28], [0.5, 4.44], [0.32, 4.6], [0.02, 4.66]], 12); g.ellipsoid([2.95, 4.24, 0], [0.85, 0.4, 0.5], 12, 5); for (const z of [-0.2, 0.2]) g.cylinder([-2.4, 4.3, z], [-2.4, 4.6, z], 0.07, 0.07, 6);
  // cab
  hull(g, arched(1.56, 1.5, 3.8, 0.55), -7.75, -5.3, IRON); const back = tip(-7.75, -1); g.use(DARK); flat(g, back, -1.2, 1.6, 1.2, 3.7, 0.01); for (const e of [-1, 1]) { g.use(GL.dark); flat(g, tip(-5.3, 1), e * 1.38 - 0.13, 2.9, e * 1.38 + 0.13, 3.6, 0.012); }
  sides(1.56, (f, X) => { g.use(GL.dark); for (const x of [-7.05, -6.0]) pane(g, f, X, x - 0.42, x + 0.42, 2.85, 3.62); sign(g, f, 'narrow', '6213', X(-6.55), 2.1, 0.42, GOLD, 0.014, 0.04, 0.08); });
  // running boards with their white edge, grab rails along the boiler
  for (const e of [1, -1]) { g.use(IRON); g.box(-0.1, 2.33, e * 1.3, 10.4, 0.07, 0.54); beam(g, [5.1, 2.33, e * 1.3], [6.5, 1.42, e * 1.2], 0.5, 0.05); g.box(-3.5, 1.75, e * 1.38, 1.7, 0.45, 0.4); g.cylinder([1.2, 1.95, e * 1.3], [3.4, 1.95, e * 1.3], 0.24, 0.24, 10); g.use(ROD); g.tube([[-5.2, 3.8, e * 1.13], [5.4, 3.75, e * 1.02]], 0.02, 4, false); }
  sides(1.572, (f, X) => { g.use(WHITE); pane(g, f, X, -5.28, 5.1, 2.28, 2.38, 0.002); });
  g.use(DARK); g.box(-0.3, 1.05, 0, 7.4, 1.5, 1.36, 'yY'); g.box(5.5, 0.55, 0, 2.9, 0.62, 1.36, 'yY'); g.box(-5.95, 0.6, 0, 2.2, 0.7, 1.36, 'yY');
  // cylinders, rods and valve gear
  for (const e of [1, -1]) {
    g.use(IRON); g.cylinder([4.85, 1.15, e * 1.24], [6.05, 1.15, e * 1.24], 0.43, 0.43, 14); g.cylinder([4.75, 1.83, e * 1.22], [6.15, 1.83, e * 1.22], 0.22, 0.22, 10); g.box(5.45, 1.5, e * 1.2, 1.1, 0.4, 0.5, 'yY'); g.box(3.9, 1.38, e * 1.24, 1.8, 0.09, 0.14); g.use(ROD); g.box(4.4, 1.15, e * 1.24, 0.9, 0.08, 0.08, 'xX'); g.box(3.8, 1.18, e * 1.24, 0.36, 0.36, 0.13); beam(g, [3.8, 1.15, e * 1.34], [0.72, 0.62, e * 1.34], 0.05, 0.17); beam(g, [2.85, 0.62, e * 1.24], [-3.4, 0.62, e * 1.24], 0.05, 0.15); beam(g, [0.72, 0.95, e * 1.4], [2.55, 1.35, e * 1.4], 0.04, 0.08); beam(g, [2.55, 1.2, e * 1.4], [2.55, 2.1, e * 1.4], 0.05, 0.1, [1, 0, 0]); beam(g, [2.55, 1.85, e * 1.36], [4.75, 1.83, e * 1.3], 0.04, 0.07);
    for (const x of [2.7, 0.72, -1.26, -3.24]) { const z = e * 0.84; g.use(IRON); wheel(g, x, 0.927, e, 18); g.use(WHITE); ring(g, [x, 0.927, z + e * 0.004], e, 0.86, 0.927, 18); g.use(DARK); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + x; g.disc([x + Math.cos(a) * 0.55, 0.927 + Math.sin(a) * 0.55, z + e * 0.005], [0, 0, e], 0.17, 6); } g.use(ROD); g.box(x, 0.62, z + e * 0.44, 0.2, 0.2, 0.04, e > 0 ? 'z' : 'Z'); }
    g.use(IRON); for (const [x, r] of [[6.55, 0.46], [4.45, 0.46], [-5.25, 0.5], [-6.65, 0.5]] as const) { wheel(g, x, r, e); g.use(WHITE); ring(g, [x, r, e * 0.834], e, r - 0.05, r, 12); g.use(IRON); } g.box(-5.95, 0.62, e * 0.98, 2.4, 0.2, 0.14); g.box(5.5, 0.6, e * 0.62, 2.6, 0.16, 0.1);
  }
  // pilot
  g.use(IRON); g.box(7.05, 1.36, 0, 1.2, 0.08, 2.9); g.box(7.6, 1.08, 0, 0.2, 0.5, 2.95); const P = (z: number, t: number): V3 => [7.68 + t * (1 - Math.abs(z) / 1.35) * 0.72, 0.84 - t * 0.68, z * (1 - t * 0.04)]; g.use(DARK); for (const e of [1, -1]) { const q: V3[] = [P(e * 1.35, 0), P(0, 0), P(0, 1), P(e * 1.35, 1)]; if (e < 0) g.quad(q[0]!, q[1]!, q[2]!, q[3]!); else g.quad(q[1]!, q[0]!, q[3]!, q[2]!); } g.use(IRON); for (let i = -6; i <= 6; i++) { const z = i * 0.215, o = (p: V3): V3 => [p[0] + 0.02, p[1], p[2]]; g.quad2(o(P(z - 0.045, 0)), o(P(z + 0.045, 0)), o(P(z + 0.045, 1)), o(P(z - 0.045, 1))); } coupler(g, 7.7, 1); beam(g, [7.6, 1.9, -1.3], [7.6, 1.9, 1.3], 0.04, 0.04); for (const e of [-1.3, 0, 1.3]) g.box(7.6, 1.62, e, 0.04, 0.55, 0.04, 'yY');
  // tender: round tank, square coal space in front
  const T = 2.68; g.use(IRON); g.cylinder([-21.6, T, 0], [-9, T, 0], 1.42, 1.42, 20); g.box(-15.2, 1.12, 0, 13.4, 0.3, 1.5); hull(g, [[-1.35, 2.6], [1.35, 2.6], [1.55, 3.3], [1.55, 4.3], [-1.55, 4.3], [-1.55, 3.3]], -14, -8.5, IRON); g.use(COAL); g.quad([-13.8, 4.31, 1.4], [-8.7, 4.31, 1.4], [-9.5, 4.62, 0.3], [-13.2, 4.62, 0.3]); g.quad([-8.7, 4.31, -1.4], [-13.8, 4.31, -1.4], [-13.2, 4.62, -0.3], [-9.5, 4.62, -0.3]); g.quad([-13.2, 4.62, 0.3], [-9.5, 4.62, 0.3], [-9.5, 4.62, -0.3], [-13.2, 4.62, -0.3]); g.face3([-8.7, 4.31, 1.4], [-8.7, 4.31, -1.4], [-9.5, 4.62, 0]); g.face3([-13.8, 4.31, -1.4], [-13.8, 4.31, 1.4], [-13.2, 4.62, 0]);
  g.use(IRON); g.cylinder([-18.4, 4.02, 0], [-18.4, 4.28, 0], 0.42, 0.42, 10); for (const x of [-20.6, -15]) g.cylinder([x - 0.04, T, 0], [x + 0.04, T, 0], 1.435, 1.435, 20, false); sides(1.42, (f, X) => { sign(g, f, 'slab', 'CANADIAN NATIONAL', X(-17), T - 0.19, 0.38, GOLD, 0.035, 0.05, 0.1); }); for (const x of [-11.2, -18.9]) bogie(g, x, 3.05, 0.46, 3); coupler(g, -21.9, -1); g.use(WHITE); for (const e of [-1, 1]) flat(g, tip(-21.62, -1), e * 0.9 - 0.06, 1.6, e * 0.9 + 0.06, 1.72, 0.01); g.use(GRIME); g.box(-8.1, 1.4, 0, 0.9, 0.12, 2.2);
}

/** Deck, steps, tank and trucks that the diesels share. */
function frame(g: Geo, L: number, at: number, base: number, y = 1.6, w = 1.5): void {
  g.use(IRON); g.box(0, y, 0, L * 2, 0.12, w * 2); g.box(0, y - 0.28, 0, L * 2 - 0.3, 0.44, w * 2 - 0.3, 'Y'); for (const e of [1, -1]) { g.box(e * (L - 0.02), y - 0.22, 0, 0.16, 0.66, w * 2, 'yY'); for (const z of [1, -1]) { g.box(e * (L - 0.42), y - 0.72, z * (w - 0.18), 0.6, 0.9, 0.34, 'Y'); g.use(YELLOW); g.box(e * (L - 0.42), y - 1.16, z * (w - 0.18), 0.62, 0.04, 0.36); g.use(IRON); } coupler(g, e * L, e); g.use(IRON); }
  hull(g, [[-0.95, 0.42], [0.95, 0.42], [1.25, 0.8], [1.25, y - 0.3], [-1.25, y - 0.3], [-1.25, 0.8]], -(at - base / 2 - 0.85), at - base / 2 - 0.85, IRON); for (const e of [1, -1]) bogie(g, e * at, base, 0.508); for (const e of [1, -1]) { rail(g, -L + 0.5, L - 0.5, e * (w - 0.05), y + 0.06, 0.95); for (const z of [0.5, w - 0.08]) g.box(e * (L - 0.1), y + 0.5, z, 0.04, 0.98, 0.04, 'yY'); }
}
const louvres = (g: Geo, f: Face, X: Along, x0: number, x1: number, y0: number, y1: number): void => { g.use(DARK); pane(g, f, X, x0, x1, y0, y1, 0.008); };

/** Canadian National 4803, a GP7 of 1953 in green with yellow bands. */
function geep(g: Geo): void {
  frame(g, 8.2, 4.72, 2.74); hull(g, arched(0.9, 1.66, 3.92, 0.2, 4), -2.7, 7.9, OLIVE); hull(g, arched(0.9, 1.66, 3.92, 0.2, 4), -7.9, -5.1, OLIVE); hull(g, arched(1.5, 1.66, 3.98, 0.42), -5.1, -2.7, OLIVE, IRON);
  sides(0.9, (f, X) => { g.use(GOLD); for (const [a, b] of [[-2.7, 7.9], [-7.9, -5.1]] as const) for (const [y, h] of [[1.86, 0.1], [3.5, 0.08]] as const) pane(g, f, X, a, b, y, y + h); louvres(g, f, X, 5.2, 7.4, 2.95, 3.42); louvres(g, f, X, 1.9, 2.9, 2.95, 3.42); for (const x of [0.4, 1.6, 2.8, 4]) louvres(g, f, X, x - 0.4, x + 0.4, 2.05, 2.35); louvres(g, f, X, -7.5, -5.6, 2.1, 2.6); sign(g, f, 'sans', 'CANADIAN NATIONAL', X(2.5), 2.5, 0.32, GOLD, 0.014, 0.06, 0.08); });
  sides(1.5, (f, X) => { g.use(GL.dark); for (const x of [-4.45, -3.4]) pane(g, f, X, x - 0.4, x + 0.4, 2.85, 3.6); g.use(GOLD); pane(g, f, X, -5.1, -2.7, 1.86, 1.96); sign(g, f, 'sans', '4803', X(-3.9), 2.2, 0.4, GOLD, 0.014); });
  for (const [x, e] of [[7.9, 1], [-7.9, -1]] as const) { const f = tip(x, e); g.use(GOLD); for (let i = 0; i < 3; i++) { const v = 1.85 + i * 0.42; for (const s of [1, -1]) { const q = [[0, v], [0.9 * s, v + 0.62], [0.9 * s, v + 0.76], [0, v + 0.14]] as V2[]; sheet(g, f, s > 0 ? q : q.reverse(), [], 0.012); } } g.use(IRON); slab(g, f, -0.26, 3.42, 0.26, 3.98, 0, 0.14); g.use(WHITE); for (const v of [3.57, 3.83]) g.disc(f.p(0, v, 0.15), f.n, 0.1, 10); for (const s of [-1, 1]) { g.use(DARK); flat(g, f, s * 0.6 - 0.24, 3.56, s * 0.6 + 0.24, 3.8, 0.014); sign(g, f, 'sans', '4803', s * 0.6, 3.61, 0.13, WHITE, 0.02, 0.08); } }
  for (const x of [-2.7, -5.1]) for (const z of [-1.2, 1.2]) { const e = x > -3 ? 1 : -1; g.use(GL.dark); flat(g, tip(x, e as 1 | -1), z - 0.2, 2.85, z + 0.2, 3.6, 0.012); } g.use(IRON); for (const x of [6.9, 5.5, 2.4]) g.cylinder([x, 4.06, 0], [x, 4.24, 0], 0.55, 0.55, 12); for (const x of [0.9, 3.7]) g.box(x, 4.2, 0, 0.5, 0.26, 0.3); g.use(ROD); g.cylinder([-3.4, 4.44, 0.5], [-2.9, 4.5, 0.5], 0.05, 0.1, 7);
}

/** Alco S-2 of the Canadian Pacific: 7020 all black with its name on a maroon board, 7069 in grey and maroon. */
function switcher(g: Geo, no: string): void {
  const black = no === '7020', body = black ? IRON : GREY; frame(g, 6.6, 3.43, 2.44); hull(g, arched(0.95, 1.66, 3.5, 0.32, 4), -2.6, 6.3, body, black ? IRON : ROOF); hull(g, arched(1.5, 1.66, 3.75, 0.5), -6, -2.6, body, black ? IRON : ROOF); g.use(IRON); g.lathe(2.5, 0, [[0.2, 3.74], [0.16, 4.05], [0.24, 4.2], [0.02, 4.2]], 10); g.box(4.9, 3.86, 0, 1.2, 0.12, 1.1);
  sides(0.95, (f, X) => {
    if (!black) { g.use(TUSCAN); pane(g, f, X, -2.6, 6.3, 1.7, 2.75, 0.01); g.use(CREAM); for (const y of [2.75, 3.3]) pane(g, f, X, -2.6, 6.3, y, y + 0.06, 0.013); sign(g, f, 'roman', 'CANADIAN PACIFIC', X(2), 2.92, 0.26, TUSCAN, 0.014, 0.06, 0.06); }
    else { const a = X(-1.7), b = X(5), u0 = Math.min(a, b), u1 = Math.max(a, b); for (const [k, m] of [[0, GOLD], [0.03, TUSCAN]] as const) { g.use(m); sheet(g, f, [[u0 + k, 3.3], [u0 + 0.22, 3.08 + k], [u1 - 0.22, 3.08 + k], [u1 - k, 3.3], [u1 - 0.22, 3.52 - k], [u0 + 0.22, 3.52 - k]], [], 0.012 + k * 0.2); } sign(g, f, 'roman', 'CANADIAN PACIFIC', X(1.65), 3.17, 0.26, GOLD, 0.024, 0.06, 0.08); }
    g.use(black ? GREY : IRON); for (const [x, y] of [[-1.9, 2.5], [-1.2, 2.5], [0.1, 2.5], [0.8, 2.5], [1.5, 2.5], [2.9, 2.5], [3.6, 2.5], [-1.2, 1.95], [-0.5, 1.95], [0.8, 1.95], [1.5, 1.95], [2.9, 1.95], [3.6, 1.95], [4.3, 1.95]] as const) pane(g, f, X, x - 0.21, x + 0.21, y - 0.15, y + 0.15, 0.014); louvres(g, f, X, 4.9, 6.1, 2.1, 2.98);
  });
  sides(1.5, (f, X) => { g.use(GL.dark); for (const x of [-5.35, -4.35, -3.3]) pane(g, f, X, x - 0.4, x + 0.4, 2.8, 3.55); if (!black) { g.use(TUSCAN); pane(g, f, X, -6, -2.6, 1.7, 2.6); g.use(CREAM); pane(g, f, X, -6, -2.6, 2.6, 2.66, 0.014); } else { g.use(GOLD); pane(g, f, X, -4.95, -3.65, 1.98, 2.56, 0.01); g.use(TUSCAN); pane(g, f, X, -4.91, -3.69, 2.02, 2.52, 0.014); } sign(g, f, 'narrow', no, X(-4.3), 2.1, 0.34, black ? GOLD : CREAM, 0.02, 0.05, 0.12); });
  const f = tip(6.3, 1); g.use(DARK); flat(g, f, -0.72, 1.85, 0.72, 3.05, 0.012); g.use(black ? IRON : GREY); for (let i = 1; i < 8; i++) flat(g, f, -0.72, 1.85 + i * 0.15, 0.72, 1.885 + i * 0.15, 0.02); g.use(IRON); slab(g, f, -0.2, 3.2, 0.2, 3.62, 0, 0.22); g.use(WHITE); g.disc(f.p(0, 3.41, 0.23), f.n, 0.15, 12); g.use(GL.dark); for (const [x, e] of [[-6, -1], [-2.6, 1]] as const) for (const z of e < 0 ? [-0.95, 0, 0.95] : [-1.22, 1.22]) flat(g, tip(x, e), z - (e < 0 ? 0.34 : 0.2), 2.8, z + (e < 0 ? 0.34 : 0.2), 3.55, 0.012);
}

/** Toronto Terminals Railway no. 1, a Whitcomb with its cab in the middle. */
function whitcomb(g: Geo): void {
  g.use(GREEN); g.box(0, 1.1, 0, 10.2, 0.5, 2.8); g.use(IRON); for (const e of [1, -1]) { bogie(g, e * 2.9, 2.1, 0.46); coupler(g, e * 5.1, e); hull(g, arched(1.08, 1.35, 2.75, 0.22, 4), e > 0 ? 1.3 : -4.7, e > 0 ? 4.7 : -1.3, GREEN, TUSCAN); g.use(IRON); g.box(e * 1.9, 3.2, 0.4, 0.3, 0.5, 0.3, 'y'); for (const z of [1, -1]) rail(g, e > 0 ? 1.5 : -5, e > 0 ? 5 : -1.5, z * 1.36, 1.35, 0.9); }
  hull(g, arched(1.46, 1.35, 3.6, 0.38), -1.3, 1.3, TUSCAN, ROOF); sides(1.46, (f, X) => { g.use(GL.dark); for (const x of [-0.66, 0.66]) pane(g, f, X, x - 0.46, x + 0.46, 2.65, 3.42); g.use(YELLOW); pane(g, f, X, -1.3, 1.3, 2.36, 2.42); sign(g, f, 'narrow', '1', X(0), 1.6, 0.6, GOLD, 0.014, 0.03); }); sides(1.08, (f, X) => { for (const e of [1, -1]) { g.use(YELLOW); pane(g, f, X, e > 0 ? 1.3 : -4.7, e > 0 ? 4.7 : -1.3, 2.36, 2.42); louvres(g, f, X, e * 3.3 - 0.8, e * 3.3 + 0.8, 1.6, 2.2); } });
  for (const e of [1, -1] as const) { const f = tip(e * 5.1, e); g.use(YELLOW); slab(g, f, -1.42, 0.45, 1.42, 1.36, 0, 0.05); g.use(DARK); for (let i = -3; i < 4; i++) { const u = i * 0.42, l: V2[] = [[u - 0.02, 0.47], [u + 0.19, 0.47], [u + 0.19 + e * 0.34, 1.34], [u - 0.02 + e * 0.34, 1.34]]; if (Math.abs(u) < 1.02) sheet(g, f, l, [], 0.056); } g.use(IRON); const h = tip(e * 4.7, e); slab(g, h, -0.18, 2.5, 0.18, 2.86, 0, 0.16); g.use(WHITE); g.disc(h.p(0, 2.68, 0.17), h.n, 0.13, 10); g.use(DARK); flat(g, h, -0.7, 1.5, 0.7, 2.3, 0.012); g.use(GL.dark); for (const z of [-1.2, 0, 1.2]) if (z || e) flat(g, tip(e * 1.3, e), z - 0.2, 3, z + 0.2, 3.45, 0.012); }
}

/** Canadian National 9159, an F7 of 1951: black with a red nose. */
function covered(g: Geo): void {
  const sec = (w: number, y1: number, up: number): V2[] => arched(w, 0.95, y1, up, 6); hull(g, sec(1.53, 3.55, 0.6), -7.4, 4.9, IRON, ROOF); for (const e of [1, -1]) bogie(g, e * 4.6, 2.74, 0.508); hull(g, [[-0.9, 0.4], [0.9, 0.4], [1.2, 0.95], [-1.2, 0.95]], -2.2, 2.2, IRON); coupler(g, -7.4, -1); g.use(DARK); flat(g, tip(-7.4, -1), -0.4, 1, 0.4, 3, 0.012);
  // nose: cross-sections that shrink and drop towards the front
  const row = (x: number, w: number, top: number, up: number): V3[] => sec(w, top, up).slice(1).concat([[-w, 0.95]]).map(([z, y]): V3 => [x, y, z]), rows = [row(4.9, 1.53, 3.55, 0.6), row(5.55, 1.5, 3.42, 0.5), row(6.2, 1.44, 2.75, 0.32), row(7, 1.3, 2.5, 0.3), row(7.45, 1.02, 2.2, 0.25), row(7.65, 0.5, 1.8, 0.15)]; g.use(NOSE); g.loft(rows, { flip: true }); const n = rows.length; for (let i = 1; i < 8; i++) g.face3(rows[n - 1]![0]!, rows[n - 1]![i + 1]!, rows[n - 1]![i]!);
  g.use(GL.dark); for (const e of [1, -1]) { const a: V3 = [5.72, 3.5, e * 0.08], b: V3 = [5.66, 3.46, e * 1.16], c: V3 = [6.2, 2.98, e * 1.2], d: V3 = [6.26, 3.05, e * 0.08], o = (p: V3): V3 => [p[0] + 0.06, p[1] + 0.07, p[2]]; if (e > 0) g.quad(o(d), o(a), o(b), o(c)); else g.quad(o(a), o(d), o(c), o(b)); }
  g.use(IRON); g.cylinder([7.1, 2.55, 0], [7.42, 2.55, 0], 0.24, 0.22, 12, false); g.use(WHITE); g.disc([7.41, 2.55, 0], [1, 0, 0], 0.2, 12); sign(g, tip(7.66, 1), 'sans', '9159', 0, 1.25, 0.2, WHITE, 0.012); coupler(g, 7.55, 1);
  sides(1.53, (f, X) => { g.use(NOSE); pane(g, f, X, 3.4, 4.9, 0.97, 3.5, 0.006); g.use(ROD); pane(g, f, X, -6.8, 3.1, 3.05, 3.42, 0.012); g.use(DARK); for (let i = 1; i < 4; i++) pane(g, f, X, -6.8, 3.1, 3.03 + i * 0.1, 3.055 + i * 0.1, 0.018); g.use(GL.dark); pane(g, f, X, 3.95, 4.75, 2.55, 3.2); for (const x of [2, -0.6, -3.2, -5.8]) pane(g, f, X, x - 0.24, x + 0.24, 2.3, 2.75); sign(g, f, 'sans', '9159', X(4.3), 1.55, 0.3, WHITE, 0.014); });
}

/** GO Transit coach 104 of 1967. */
function commuter(g: Geo): void {
  hull(g, arched(1.5, 0.95, 3.3, 0.55), -12.9, 12.9, GOWHITE); for (const e of [1, -1]) { bogie(g, e * 8.9, 2.6, 0.46); coupler(g, e * 12.9, e); } g.use(IRON); g.box(0, 0.75, 0, 9.5, 0.5, 2.3, 'Y');
  sides(1.5, (f, X, e) => { g.use(GL.dark); for (let i = -7; i <= 7; i++) { if (Math.abs(i) === 6) continue; pane(g, f, X, i * 1.46 - 0.52, i * 1.46 + 0.52, 2.1, 2.82); } for (const s of [1, -1]) { const x = s * 8.76; g.use(ROD); pane(g, f, X, x - 0.72, x + 0.72, 1, 3.15, 0.008); g.use(GOWHITE); for (const k of [-0.35, 0.35]) pane(g, f, X, x + k - 0.32, x + k + 0.32, 1.04, 3.1, 0.013); g.use(GL.dark); for (const k of [-0.35, 0.35]) pane(g, f, X, x + k - 0.2, x + k + 0.2, 2.1, 2.82, 0.018); } g.use(GOGREEN); pane(g, f, X, -12.85, 12.85, 0.97, 1.1); sign(g, f, 'geo', 'GO', X(e * 11.5), 1.32, 0.52, GOGREEN, 0.014, 0.02, 0.06); sign(g, f, 'sans', '104', X(-e * 11.6), 1.5, 0.2, GOGREEN, 0.014); });
  for (const e of [1, -1] as const) { const f = tip(e * 12.9, e); g.use(GL.dark); for (const u of [-0.98, 0, 0.98]) flat(g, f, u - 0.31, 2.2, u + 0.31, 3.1, 0.012); g.use(DARK); for (const u of [-0.47, 0.44]) flat(g, f, u, 1.05, u + 0.03, 3.3, 0.012); g.use(GOGREEN); for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const v = 1 + i * 0.26, q: V2[] = [[0, v + 0.34], [1.48 * s, v - 0.02], [1.48 * s, v + 0.1], [0, v + 0.46]]; sheet(g, f, s > 0 ? [q[0]!, q[1]!, q[2]!, q[3]!] : [q[3]!, q[2]!, q[1]!, q[0]!], [], 0.016); } g.use(WHITE); for (const u of [-1.05, 1.05]) g.disc(f.p(u, 3.42, 0.03), f.n, 0.12, 8); }
}

/** Maroon day coach of the Canadian Pacific, riveted steel under a black clerestory. */
function varnish(g: Geo): void {
  hull(g, arched(1.5, 1.12, 3.25, 0.32, 4), -12.4, 12.4, TUSCAN, ROOF); hull(g, arched(0.82, 3.4, 3.92, 0.16, 3), -11.6, 11.6, TUSCAN, ROOF, true); for (const e of [1, -1]) { bogie(g, e * 8.7, 3.3, 0.46, 3); coupler(g, e * 12.4, e); g.use(IRON); g.box(e * 11.95, 0.72, 0, 0.8, 0.7, 2.7, 'Y'); } g.use(IRON); g.box(-1, 0.85, 0, 5, 0.5, 2.1, 'Y');
  sides(1.5, (f, X) => { for (let i = 0; i < 10; i++) for (const k of [-0.4, 0.4]) { const x = -9 + i * 2 + k; g.use(GOLD); pane(g, f, X, x - 0.335, x + 0.335, 1.92, 2.82, 0.006); g.use(GL.dark); pane(g, f, X, x - 0.3, x + 0.3, 1.96, 2.78, 0.012); } for (const s of [1, -1]) { g.use(DARK); pane(g, f, X, s * 11.95 - 0.38, s * 11.95 + 0.38, 1.15, 3.1); g.use(GOLD); pane(g, f, X, s * 11.4 - 0.02, s * 11.4 + 0.02, 1.4, 2.6); } g.use(GOLD); pane(g, f, X, -11.2, 11.2, 1.72, 1.745); sign(g, f, 'slab', 'CANADIAN PACIFIC', X(0), 2.96, 0.21, GOLD, 0.014, 0.06, 0.45); }); sides(0.82, (f, X) => { g.use(GL.dark); for (let i = -7; i <= 7; i++) pane(g, f, X, i * 1.45 - 0.45, i * 1.45 + 0.45, 3.6, 3.84); });
  for (const e of [1, -1] as const) { const f = tip(e * 12.4, e); g.use(DARK); flat(g, f, -0.42, 1.15, 0.42, 3.05, 0.012); g.use(IRON); for (const u of [-0.55, 0.45]) slab(g, f, u, 1.1, u + 0.1, 3.2, 0, 0.14); }
}

/** Van for the crew at the end of a freight train, with a lookout on its roof. */
function caboose(g: Geo): void {
  hull(g, arched(1.42, 1.12, 3.1, 0.3, 4), -3.8, 3.8, TUSCAN, ROOF); hull(g, arched(1.58, 3.1, 3.14, 0.32, 4), -5, 5, ROOF, ROOF); hull(g, arched(1.12, 3.3, 4.25, 0.2, 4), -0.4, 1.7, TUSCAN, ROOF); for (const e of [1, -1]) { bogie(g, e * 3.1, 1.7, 0.42); coupler(g, e * 5.1, e); g.use(IRON); g.box(e * 4.45, 1.05, 0, 1.3, 0.16, 2.7); g.box(e * 4.9, 0.72, 0, 0.36, 0.6, 2.7, 'yY'); for (const z of [-1.28, 1.28]) g.box(e * 5.02, 2.1, z, 0.05, 2, 0.05, 'yY'); for (const y of [1.6, 2.05]) beam(g, [e * 5.02, y, -1.28], [e * 5.02, y, 1.28], 0.04, 0.04); g.box(e * 5.02, 1.6, 0.62, 0.05, 1, 0.05, 'yY'); g.use(RED); g.cylinder([e * 5.06, 2.35, -0.6], [e * 5.1, 2.35, -0.6], 0.22, 0.22, 10); }
  sides(1.42, (f, X) => { g.use(GL.dark); for (const x of [-2.6, 0.6, 2.6]) pane(g, f, X, x - 0.3, x + 0.3, 2.05, 2.75); g.use(DARK); for (let x = -3.6; x < 3.7; x += 0.4) pane(g, f, X, x - 0.008, x + 0.008, 1.15, 3.05, 0.006); }); sides(1.12, (f, X) => { g.use(GL.dark); for (const x of [0.15, 1.15]) pane(g, f, X, x - 0.32, x + 0.32, 3.62, 4.18); }); g.use(GL.dark); for (const [x, e] of [[1.7, 1], [-0.4, -1]] as const) for (const u of [-0.55, 0.55]) flat(g, tip(x, e), u - 0.32, 3.62, u + 0.32, 4.18, 0.012); g.use(DARK); for (const e of [1, -1] as const) flat(g, tip(e * 3.8, e), -0.38, 1.15, 0.38, 2.95, 0.012); g.use(IRON); g.cylinder([-2.2, 3.4, 0.6], [-2.2, 4.1, 0.6], 0.09, 0.09, 7);
}

/** Boxcar with its timber frame on the outside. */
function boxcar(g: Geo): void {
  const w = 1.36, top = 3.62; hull(g, [[-w, 1.08], [w, 1.08], [w, top], [0, 3.95], [-w, top]], -6.05, 6.05, CLAD, ROOF); g.use(IRON); g.box(0, 0.98, 0, 12.1, 0.2, 2.5, 'Y'); for (const e of [1, -1]) { bogie(g, e * 4.3, 1.68, 0.42); coupler(g, e * 6.05, e); } g.use(DECK); g.box(0, 4, 0, 12.3, 0.05, 0.6);
  sides(w, (f, X) => {
    g.use(CLAD); const at = [-6, -4.6, -3.2, -1.15, 1.15, 3.2, 4.6, 6]; for (const x of at) { const u = X(x); slab(g, f, u - 0.06, 1.08, u + 0.06, top, 0, 0.12, 'tb'); } for (const [y0, y1] of [[1.06, 1.24], [top - 0.14, top]] as const) { const a = X(-6.05), b = X(6.05); slab(g, f, Math.min(a, b), y0, Math.max(a, b), y1, 0, 0.13, 'lr'); }
    for (const [a, b, up] of [[-6, -4.6, 1], [-4.6, -3.2, 1], [-3.2, -1.15, 1], [1.15, 3.2, 0], [3.2, 4.6, 0], [4.6, 6, 0]] as const) { const p = f.p(X(a), up ? 1.24 : top - 0.14, 0.06), q = f.p(X(b), up ? top - 0.14 : 1.24, 0.06); beam(g, p, q, 0.1, 0.1, f.n, false); }
    // sliding door
    slab(g, f, -0.95, 1.24, 0.95, top - 0.14, 0, 0.07); g.use(IRON); slab(g, f, -1.1, top - 0.2, 2.9, top - 0.13, 0.05, 0.16); for (const y of [1.7, 2.9]) flat(g, f, -0.95, y, 0.95, y + 0.09, 0.076); for (let i = 0; i < 6; i++) { const u = X(5.75); flat(g, f, u - 0.2, 1.35 + i * 0.38, u + 0.2, 1.38 + i * 0.38, 0.18); }
  });
  for (const e of [1, -1] as const) { const f = tip(e * 6.05, e); g.use(CLAD); for (const u of [-1.3, -0.45, 0.45, 1.3]) slab(g, f, u - 0.06, 1.08, u + 0.06, top + (Math.abs(u) < 1 ? 0.2 : 0), 0, 0.1, 'tb'); slab(g, f, -1.36, 2.3, 1.36, 2.42, 0, 0.09, 'lr'); } g.use(IRON); g.cylinder([6.2, 4.15, 0.75], [6.24, 4.15, 0.75], 0.2, 0.2, 10); g.box(6.2, 3.1, 0.75, 0.04, 2.1, 0.04, 'yY');
}

/** Wooden tank car that carried vinegar. */
function vat(g: Geo): void {
  g.use(IRON); g.box(0, 0.98, 0, 11, 0.26, 2.3); g.use(DECK); g.box(0, 1.16, 0, 11, 0.1, 2.7); for (const e of [1, -1]) { bogie(g, e * 3.9, 1.68, 0.42); coupler(g, e * 5.5, e); } g.use(STAVE); for (const x of [-3.8, -1.3, 1.3, 3.8]) g.box(x, 1.4, 0, 0.3, 0.5, 2); g.cylinder([-4.7, 2.5, 0], [4.7, 2.5, 0], 1.15, 1.15, 18); g.use(IRON); for (let i = 0; i < 9; i++) { const x = -4.4 + i * 1.1; g.cylinder([x - 0.03, 2.5, 0], [x + 0.03, 2.5, 0], 1.168, 1.168, 18, false); } g.use(STAVE); g.cylinder([0, 3.55, 0], [0, 4, 0], 0.4, 0.4, 10);
  sides(1.15, (f, X) => { sign(g, f, 'slab', 'REINHART VINEGARS', X(0), 2.3, 0.42, WHITE, 0.03, 0.06, 0.06); }); g.use(IRON); for (const e of [1, -1]) rail(g, -5.4, 5.4, e * 1.3, 1.2, 0.85, 2.7);
}

/** Flat car with an empty deck. */
function flatcar(g: Geo): void {
  const y = 1.24; g.use(DECK); g.quad([-6.1, y, 1.42], [6.1, y, 1.42], [6.1, y, -1.42], [-6.1, y, -1.42], [[-6.1, 1.42], [6.1, 1.42], [6.1, -1.42], [-6.1, -1.42]]); g.use(IRON); g.box(0, 1.02, 0, 12.2, 0.42, 2.84, 'Y'); for (const e of [1, -1]) { bogie(g, e * 4.3, 1.68, 0.42); coupler(g, e * 6.1, e); for (let i = 0; i < 7; i++) g.box(-5.4 + i * 1.8, 1.05, e * 1.45, 0.14, 0.26, 0.1, e > 0 ? 'z' : 'Z'); } g.box(5.9, 1.8, 1, 0.05, 1.2, 0.05, 'y'); g.cylinder([5.9, 2.4, 1], [5.9, 2.44, 1], 0.24, 0.24, 10);
}

/** Orange locomotive crane with a black lattice boom. */
function crane(g: Geo): void {
  g.use(IRON); g.box(0, 1.05, 0, 7.4, 0.42, 2.8); for (const e of [1, -1]) { bogie(g, e * 2.4, 1.6, 0.42); coupler(g, e * 3.7, e); } g.cylinder([0, 1.26, 0], [0, 1.5, 0], 1.1, 1.1, 14, false);
  hull(g, [[-1.25, 1.5], [1.25, 1.5], [1.25, 3.1], [0.95, 3.45], [-0.95, 3.45], [-1.25, 3.1]], -3, 0.3, ORANGE); hull(g, [[0.2, 1.5], [1.25, 1.5], [1.25, 3.45], [1.05, 3.7], [0.4, 3.7], [0.2, 3.45]], 0.3, 1.9, ORANGE); const f = tip(1.9, 1); g.use(GL.dark); flat(g, f, -1.15, 2.5, -0.3, 3.35, 0.012); sides(1.25, (q, X, e) => { if (e > 0) pane(g, q, X, 0.55, 1.65, 2.5, 3.3); }); g.use(DARK); sides(1.25, (q, X) => { pane(g, q, X, -2.6, -0.9, 1.9, 2.7); }); flat(g, tip(-3, -1), -0.9, 1.8, 0.9, 2.8, 0.012);
  g.use(IRON); const a: V3 = [1.5, 1.95, -0.45], b: V3 = [9.6, 7.9, -0.45]; lattice(g, a, b, [0.5, 0.85, 0.4], 12); for (const z of [-0.85, 0.85]) beam(g, [-1.4, 3.4, z], [-0.7, 4.7, z * 0.5 - 0.2], 0.09, 0.09); beam(g, [-0.7, 4.7, -0.65], [-0.7, 4.7, 0.25], 0.09, 0.09); for (const z of [-0.62, -0.28]) g.tube([[-0.7, 4.7, z], [9.5, 8, z]], 0.014, 3, false); g.tube([[9.75, 7.9, -0.45], [9.75, 5.2, -0.45]], 0.014, 3, false); g.cylinder([9.62, 7.95, -0.6], [9.62, 7.95, -0.3], 0.24, 0.24, 10); g.use(YELLOW); g.box(9.75, 5, -0.45, 0.24, 0.5, 0.2); g.use(IRON); g.tube([[9.75, 4.75, -0.45], [9.75, 4.55, -0.45], [9.88, 4.45, -0.45], [9.9, 4.6, -0.45]], 0.035, 4, false);
}
/** Small red works crane with a yellow boom. */
function jib(g: Geo): void {
  g.use(IRON); g.box(0, 0.8, 0, 4, 0.34, 2.4); for (const x of [-1.2, 1.2]) for (const e of [1, -1]) wheel(g, x, 0.42, e); hull(g, [[-1.05, 1], [1.05, 1], [1.05, 2.4], [0.8, 2.65], [-0.8, 2.65], [-1.05, 2.4]], -1.9, 0.9, RED); g.use(GL.dark); sides(1.05, (f, X) => { pane(g, f, X, -0.2, 0.7, 1.75, 2.4); }); flat(g, tip(0.9, 1), 0.1, 1.75, 0.9, 2.4, 0.012); g.use(YELLOW); lattice(g, [1.1, 1.2, -0.3], [4.4, 6.4, -0.3], [0.35, 0.45, 0.25], 9); g.use(IRON); g.tube([[-0.8, 2.7, -0.3], [4.35, 6.45, -0.3]], 0.014, 3, false); g.tube([[4.5, 6.4, -0.3], [4.5, 4.4, -0.3]], 0.014, 3, false); g.box(4.5, 4.3, -0.3, 0.18, 0.3, 0.14);
}

export interface Stock { /** From the middle to the front and to the back. */ x1: number; x0: number; /** Half the distance between its trucks. */ base: number; build: (g: Geo) => void; /** Body for the far model: from, to, foot, top, half width, colour. */ far: [number, number, number, number, number, number][] }
export const STOCK = {
  northern: { x1: 8.4, x0: -22.4, base: 5, build: northern, far: [[-5.3, 6.5, 1.9, 4.25, 1.1, IRON], [-7.7, -5.3, 1.5, 4.3, 1.56, IRON], [-21.7, -8.5, 1, 4.1, 1.4, IRON], [-7, 7.6, 0.2, 1.9, 1.4, GRIME], [-21.5, -8.5, 0.2, 1, 1, GRIME]] },
  geep: { x1: 8.7, x0: -8.7, base: 4.72, build: geep, far: [[-7.9, 7.9, 1.66, 4.1, 0.9, OLIVE], [-5.1, -2.7, 1.66, 4.35, 1.5, OLIVE], [-8.2, 8.2, 0.3, 1.66, 1.4, IRON]] },
  s7020: { x1: 7.1, x0: -7.1, base: 3.43, build: (g: Geo) => switcher(g, '7020'), far: [[-2.6, 6.3, 1.66, 3.75, 0.95, IRON], [-6, -2.6, 1.66, 4.15, 1.5, IRON], [-6.6, 6.6, 0.3, 1.66, 1.4, IRON]] },
  s7069: { x1: 7.1, x0: -7.1, base: 3.43, build: (g: Geo) => switcher(g, '7069'), far: [[-2.6, 6.3, 1.66, 3.75, 0.95, TUSCAN], [-6, -2.6, 1.66, 4.15, 1.5, TUSCAN], [-6.6, 6.6, 0.3, 1.66, 1.4, IRON]] },
  whitcomb: { x1: 5.6, x0: -5.6, base: 2.9, build: whitcomb, far: [[-4.7, 4.7, 1.3, 2.9, 1.08, GREEN], [-1.3, 1.3, 1.3, 3.9, 1.46, TUSCAN], [-5.1, 5.1, 0.3, 1.3, 1.4, IRON]] },
  covered: { x1: 8, x0: -7.9, base: 4.6, build: covered, far: [[-7.4, 4.9, 0.95, 4, 1.53, IRON], [4.9, 7.5, 0.95, 3.1, 1.4, NOSE], [-7, 7, 0.2, 0.95, 1.1, GRIME]] },
  commuter: { x1: 13.4, x0: -13.4, base: 8.9, build: commuter, far: [[-12.9, 12.9, 0.95, 3.75, 1.5, GOWHITE], [-10.5, 10.5, 0.2, 0.95, 1.1, GRIME]] },
  varnish: { x1: 12.9, x0: -12.9, base: 8.7, build: varnish, far: [[-12.4, 12.4, 1.12, 3.45, 1.5, TUSCAN], [-11.6, 11.6, 3.45, 4, 0.82, ROOF], [-11, 11, 0.2, 1.12, 1.1, GRIME]] },
  caboose: { x1: 5.6, x0: -5.6, base: 3.1, build: caboose, far: [[-3.8, 3.8, 1.1, 3.35, 1.42, TUSCAN], [-0.4, 1.7, 3.35, 4.4, 1.12, TUSCAN], [-5, 5, 0.2, 1.1, 1.3, GRIME]] },
  boxcar: { x1: 6.5, x0: -6.5, base: 4.3, build: boxcar, far: [[-6.05, 6.05, 1.05, 3.85, 1.42, CLAD], [-5.5, 5.5, 0.2, 1.05, 1.1, GRIME]] },
  vat: { x1: 6, x0: -6, base: 3.9, build: vat, far: [[-4.7, 4.7, 1.4, 3.6, 1.1, STAVE], [-5.5, 5.5, 0.2, 1.2, 1.2, GRIME]] },
  flatcar: { x1: 6.6, x0: -6.6, base: 4.3, build: flatcar, far: [[-6.1, 6.1, 0.85, 1.24, 1.42, DECK], [-5.5, 5.5, 0.2, 0.85, 1.1, GRIME]] },
  crane: { x1: 4.2, x0: -4.2, base: 2.4, build: crane, far: [[-3, 1.9, 1.5, 3.5, 1.25, ORANGE], [-3.7, 3.7, 0.2, 1.3, 1.4, GRIME]] },
  jib: { x1: 2.2, x0: -2.2, base: 1.2, build: jib, far: [[-1.9, 0.9, 1, 2.6, 1.05, RED], [-2, 2, 0.2, 1, 1.2, GRIME]] },
} satisfies Record<string, Stock>;
export type StockName = keyof typeof STOCK;

/** One vehicle, in detail or as plain bodies. */
export function vehicle(name: StockName, hi: boolean): Geo {
  const g = new Geo(), s: Stock = STOCK[name]; if (hi) s.build(g); else for (const [x0, x1, y0, y1, w, m] of s.far) { g.use(m); g.box((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, w * 2, 'y'); } return g;
}
