/** Full-size crew-cab pickup: cab, hood and bed cut from one shell, open box behind. */
import { Geo, type V2 } from '../../core/geo.ts';
import { type Body, brim, buildBody, flap, type Look, pair, shut, type Side } from './kit/body.ts';
import type { CarDef } from './kit/carshell.ts';
import { circle, grille, lamp, trimmings, wheels } from './kit/features.ts';
import { VM } from './kit/mats.ts';
import { ramp, rounded, vault } from './kit/math.ts';
import { barProfile, sweep, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';

export const PICKUP: CarDef = {
  len: 5.85, zF: -1.965, zR: 1.715, tyreR: 0.4, tyreW: 0.27, track: 0.86, archR: 0.47,
  half: [[-2.925, 0.95], [-2.4, 0.975], [-1.965, 0.99], [-0.9, 0.975], [0.6, 0.975], [1.715, 0.99], [2.925, 0.965]],
  crease: [[-2.925, 1.075], [-1.9, 1.105], [0, 1.115], [1.2, 1.13], [2.925, 1.15]],
  belt: [[-2.925, 1.28], [-1.2, 1.29], [-0.6, 1.292], [0.2, 1.305], [1.2, 1.33], [2.925, 1.4]],
  sill: 0.42, ledge: [[-1.6, 0], [-1.2, 0.014], [-0.8, 0.026], [0.8, 0.03], [1.1, 0.02], [1.25, 0], [2.925, 0]],
  ledgeSoft: [[-1.2, 0.03], [0.9, 0.028], [2.925, 0.05]], glass: [0.26, 0.2], flare: [0.03, 0.2], barrel: 0.07,
  creaseSoft: 0.011, undercut: [0.012, 0.24], swage: { line: [[-1.3, 0.62], [0, 0.64], [1.2, 0.665]], deep: 0.02, over: 0.3, lip: 0.045 }, crisp: [0.013, 0.011],
  lower: [[-2.925, 1.15], [-2.75, 1.205], [-2.4, 1.25], [-1.8, 1.28], [-1.2, 1.3], [-0.9, 1.31], [0.5, 1.33], [1.0, 1.385], [1.2, 1.4], [2.925, 1.41]],
  crown: [[-2.925, 0.07], [-1.2, 0.05], [0.9, 0.02], [1.15, 0], [2.925, 0]],
  screen: { a: [-1.17, 1.312], b: [-0.32, 1.86], sag: 0.02, bow: 0.22 },
  roof: vault([0.3, 1.94], [[-0.6, 8.5], [-0.15, 3.8], [0.1, 1.2], [0.3, 0], [0.8, -1.3], [1.1, -2.5], [1.4, -3]]), roofCrown: 0.05,
  back: { a: [1.05, 1.9], b: [1.19, 1.38], sag: 0, bow: 0, soft: 0.07 },
  nose: [[0.3, -2.77], [0.42, -2.85], [0.52, -2.905], [0.6, -2.922], [0.74, -2.925], [0.79, -2.882], [0.9, -2.872], [1.0, -2.862], [1.08, -2.85], [1.14, -2.82], [1.2, -2.73], [1.26, -2.55], [1.34, -2.45], [2.2, -2.3]],
  tail: [[0.4, 2.82], [0.5, 2.9], [0.56, 2.922], [0.7, 2.925], [0.76, 2.9], [0.8, 2.848], [1.0, 2.852], [1.3, 2.858], [1.37, 2.86], [1.5, 2.84]],
  noseBow: [0.1, 0.14], tailBow: [0.03, 0.03], cornerF: [0.28, 0.36], cornerR: [0.09, 0.1],
  edgeIn: [[-2.925, 0.17], [-2, 0.15], [-1.1, 0.1], [-0.5, 0.09], [0.3, 0.13], [0.9, 0.12], [1.25, 0.06], [2.925, 0.06]],
  edgeDown: [[-2.925, 0.1], [-2, 0.1], [-1.1, 0.08], [-0.5, 0.075], [0.3, 0.1], [0.9, 0.1], [1.25, 0.045], [2.925, 0.045]],
  fan: { x: 0.5, zf: -2.4, zr: 2.44, rf: 0.5, rr: 0.5 }, header: 0.08,
  relief: { top: (x, z) => 0.022 * ramp(0.6 + 0.04 * z, 0.5 + 0.04 * z, x) * ramp(-2.85, -2.5, z) * ramp(-1.1, -1.35, z) },
};
/** The field pressed into the tailgate: half its width, from, to, and how wide the slopes at its edges are. Only near, where they have lines of their own in the mesh, and one halfway down, where they are steepest. */
const FIELD = [0.67, 0.872, 1.178] as const, SLOPE = 0.036;
const PRESSED: CarDef = { ...PICKUP, relief: { ...PICKUP.relief, rear(x, y) { const [w, y0, y1] = FIELD, a = Math.abs(x) - w + 0.07, b = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + 0.07; return -0.016 * ramp(0, -SLOPE, Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)) - 0.07); } } };
/** Slot between cab and bed. */
const GAP: V2 = [1.205, 1.232];

function nose(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2, s = b.s, F = (l: V2[]) => b.front(l), E = -0.08, cy = (u: number) => b.crestU(u);
  // valance, bumper with rounded ends, then the tall grille between stacked lamps
  if (!far) p.region({ poly: [[E, 0], ...b.side([[-2.44, 0.3], [-2.44, 0.49]]), ...F([[0.6, 0.475], [E, 0.47]])], mat: VM.trim });
  p.region({ poly: [...F(near ? [[E, 0.49], [0.35, 0.492], [0.7, 0.5]] : [[E, 0.5]]), ...b.side(far ? [[-2.5, 0.5], [-2.5, 0.775]] : [[-2.56, 0.545], [-2.5, 0.58], [-2.5, 0.72], [-2.52, 0.765]]), ...F(near ? [[0.6, 0.775], [E, 0.775]] : [[E, 0.775]])], mat: far ? VM.steel : VM.chrome });
  const o: V2[] = near ? [[0, 0.815], [0.5, 0.817], [0.6, 0.835], [0.625, 0.9], [0.625, 1.08], [0.6, 1.12], [0.3, 1.13], [0, 1.132]] : [[0, 0.815], [0.6, 0.825], [0.62, 1.11], [0, 1.132]];
  if (far) { p.region({ poly: F([[E, 0.775], [0.62, 0.775], [0.62, 1.11], [E, 1.11]]), mat: VM.gap }); p.region({ poly: F([[0.68, 0.88], [0.9, 0.88], [0.9, 1.09], [0.68, 1.09]]), mat: VM.head }); return; }
  grille(b, p, o, [0.862, 0.922, 0.982, 1.042].map((y) => ({ y, h: 0.028, x: 0.6, mat: VM.chrome, in: 0.012 })), { depth: 0.07, wall: VM.chrome, mat: VM.gap });
  const u0 = s.ux(0.655, 0.95), u1 = s.uz(-2.54, 0.98);
  lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (u, t) => Math.min(1.135, cy(u) - 0.03) - 0.02 * t, h: (t) => 0.285 - 0.06 * ramp(0.6, 1, t),
    glow: [{ t: [0.03, 0.12], f: [0.08, 0.92], mat: VM.head, n: 1 }, { t: [0.12, 0.62], f: [0.82, 0.92], mat: VM.head, n: 3 }, { t: [0.12, 0.62], f: [0.08, 0.18], mat: VM.head, n: 3 }, { t: [0.76, 0.94], f: [0.12, 0.88], mat: 'blink', n: 2 }],
    eyes: [[0.36, 0.67, 0.036], [0.36, 0.34, 0.036]], block: { t: [0.05, 0.6], f: [0.1, 0.9], mat: VM.head },
  });
  if (!near) return;
  // plate pocket, fog lamps, tow hooks
  p.region({ poly: F(rounded([[0.6, 0.575], [0.79, 0.585], [0.79, 0.69], [0.6, 0.7]], 0.02, 0.03)), mat: VM.gap, inset: 0.035, wall: VM.trim });
  p.region({ poly: circle(s.ux(0.7, 0.637), 0.637, 0.042, 10, 0.036), mat: VM.lens, inset: 0.02, wall: VM.chrome });
  p.region({ poly: F([[E, 0.56], [0.3, 0.56], [0.34, 0.59], [0.34, 0.7], [0.3, 0.725], [E, 0.725]]), mat: VM.trim, inset: 0.012, wall: VM.gap });
  p.region({ poly: F([[0.4, 0.415], [0.5, 0.415], [0.5, 0.445], [0.4, 0.445]]), mat: VM.red2 });
}

function tail(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, far = b.lod === 2, R = (l: V2[]) => b.rear(l), E = -0.08;
  p.region({ poly: [...R(far ? [[E, 0.52]] : [[E, 0.52], [0.7, 0.52]]), ...b.side(far ? [[2.62, 0.52], [2.62, 0.765]] : [[2.66, 0.54], [2.62, 0.58], [2.62, 0.72], [2.64, 0.762]]), ...R([[E, 0.765]])], mat: far ? VM.steel : VM.chrome });
  // tall lamps on the corner posts, tailgate between them
  p.region({ poly: far ? R([[0.72, 0.86], [0.72, 1.28], [0.9, 1.28], [0.9, 0.86]]) : [...R([[0.79, 0.84], [0.79, 1.3]]), ...b.side([[2.72, 1.3], [2.74, 0.84]])], mat: near ? VM.red2 : VM.tail, inset: near ? 0.003 : 0, wall: VM.gap });
  if (!near) return;
  const L = (y0: number, y1: number, m: number, x = 0.812): void => { p.region({ poly: [...R([[x, y0], [x, y1]]), ...b.side([[2.775, y1], [2.785, y0]])], mat: m, inset: 0.003, wall: VM.gap }); };
  L(1.12, 1.27, VM.tail); L(1.02, 1.1, side > 0 ? VM.blinkR : VM.blinkL); L(0.93, 1.0, VM.back);
  shut(p, R([[0.755, 1.372], [0.755, 0.83], [E, 0.83]]), 0.009);
  p.region({ poly: R(rounded([[E, 1.215], [0.13, 1.215], [0.13, 1.285], [E, 1.285]], [0, 0.02, 0.02, 0], 0.03)), mat: VM.trim, inset: 0.014, wall: VM.gap });
  // the edges of the pressed field, the edge above that spoils the wind
  for (const d of [0, SLOPE / 2, SLOPE]) { const [w, y0, y1] = FIELD; p.line(R(rounded([[E, y0 + d], [w - d, y0 + d], [w - d, y1 - d], [E, y1 - d]], [0, 0.07 - d * 0.8, 0.07 - d * 0.8, 0], 0.04))); }
  p.region({ poly: R([[E, 1.335], [0.74, 1.335], [0.74, 1.35], [E, 1.35]]), mat: VM.trim });
  // step in the bumper with the plate
  p.region({ poly: R([[E, 0.56], [0.24, 0.56], [0.27, 0.72], [E, 0.72]]), mat: VM.trim, inset: 0.02, wall: VM.gap });
  p.region({ poly: R([[E, 0.752], [0.74, 0.752], [0.74, 0.768], [E, 0.768]]), mat: VM.trim });
}

export const PICKUP_LOOK: Look = {
  def: PICKUP, low: { chin: 0.36, tail: 0.5 }, paint: { body: VM.paint },
  window: { frame: 0.06, rear: [[0.985, 0], [0.995, 0.3], [0.955, 1]], pillars: [[0.09, 0.1, 0.05]], trim: VM.gloss },
  doors: [
    [[-0.985, 1.27], [-1.0, 1.15], [-1.0, 0.7], [-0.97, 0.53], [-0.9, 0.475], [-0.4, 0.47], [0.4, 0.47], [0.95, 0.475], [1.04, 0.52], [1.075, 0.62], [1.09, 0.8], [1.095, 1.1], [1.095, 1.335]],
    [[0.09, 1.3], [0.095, 1.1], [0.095, 0.8], [0.09, 0.47]],
  ],
  hood: { face: [[0, 1.152], [0.3, 1.15], [0.6, 1.142], [0.72, 1.143], [0.78, 1.147]], top: [[0.815, -2.4], [0.835, -2.0], [0.84, -1.5], [0.835, -1.1]] },
  screen: { pillar: 0.065, z0: -1.065, z1: -0.3, cowl: 0.1 },
  backlight: { pillar: 0.14, z0: 1.062, z1: 1.145 },
  frameSeam: 0.03, upper: 0.08, pitch: 0.24, pitchTop: 0.24,
  belt(b, p, side) {
    nose(b, p, side); tail(b, p, side);
    if (b.lod < 2) p.region({ poly: b.side([[GAP[0], 0.3], [GAP[1], 0.3], [GAP[1], 1.6], [GAP[0], 1.6]]), mat: VM.gap, inset: b.lod ? 0 : 0.03, wall: VM.gap });
    // a row below the rail of the box: it catches the sky all along
    if (!b.lod) p.line(b.crest.filter((h) => h.p[2] > 1.26 && h.p[2] < 2.7).map((h) => [h.u, h.p[1] - 0.05]));
    if (!b.lod && side < 0) flap(b, p, 2.42, 1.02, 0.17, 0.16, b.paint);
  },
  over(b, p) {
    if (!b.lod) brim(b, p, true, false, 0.76, [0.06]);
    const near = b.lod === 0, w = b.crestX(2) - 0.075, E = -0.1;
    // rows across the steep back wall of the cab
    if (b.lod < 2) for (const z of near ? [1.02, 1.05, 1.09, 1.14, 1.18] : [1.04, 1.18]) p.line([0, 0.3, 0.6, b.crestX(z) - 0.05].map((x) => [x, z]));
    if (b.lod < 2) p.region({ poly: [[E, GAP[0]], [1.1, GAP[0]], [1.1, GAP[1]], [E, GAP[1]]], mat: VM.gap, inset: near ? 0.03 : 0, wall: VM.gap });
    const bed: V2[] = [[E, 1.3], [w, 1.3], [w, 2.79], [E, 2.79]];
    p.region({ poly: near ? rounded(bed, [0, 0.03, 0.03, 0], 0.03) : bed, mat: VM.trim, inset: b.lod === 2 ? 0 : 0.5, wall: VM.trim });
    if (near) p.region({ poly: [[w + 0.004, 1.29], [1.1, 1.29], [1.1, 2.8], [w + 0.004, 2.8]], mat: VM.trim, inset: -0.006, wall: VM.trim });
  },
};
const NEAR: Look = { ...PICKUP_LOOK, def: PRESSED };
export const PICKUP_WHEEL: WheelStyle = { r: 0.4, w: 0.27, rim: 0.252, kind: 'five', own: true };

export function pickup(lod: number): Geo {
  const g = new Geo(), b = buildBody(lod ? PICKUP_LOOK : NEAR, lod, g);
  wheels(b, g, PICKUP_WHEEL);
  trimmings(b, g, {
    body: VM.paint, reg: 'BK 38420', mirror: { z: -0.82, y: 1.31, size: [0.235, 0.2, 0.13], round: 14, mat: VM.trim }, handles: { z: [-0.08, 0.93], up: 0.03, mat: VM.chrome },
    plateF: 0.643, plateR: 0.64, sink: 0.008, wipers: { z0: -1.065, bow: 0.22, x: [[-0.61, 0.28], [0.03, 0.76]], blade: [0.56, 0.56] }, fin: 0.85,
  });
  if (lod < 2) pair(g, (q) => {
    // running board, wheel houses inside the box
    q.use(VM.trim);
    if (lod) q.box(0.93, 0.375, 0.02, 0.14, 0.05, 2.7, 'x'); else sweep(q, [[0.86, 0.36, -1.34], [0.93, 0.37, -1.26], [0.93, 0.37, 1.02], [0.86, 0.36, 1.1]], [0, 1, 0], barProfile(0.13, 0.05, 0.014), {});
    q.box(0.76, 1.0, 1.715, 0.24, 0.22, 0.95, 'xY');
  });
  if (!lod) {
    // third brake lamp on the roof edge, hitch receiver
    g.use(VM.stop).box(0, b.s.over(0, 1.03).p[1] - 0.012, 1.052, 0.34, 0.02, 0.012, 'z');
    g.use(VM.trim).box(0, 0.45, 2.86, 0.09, 0.08, 0.14);
  }
  return g;
}
export const pickupLods = () => [0, 1, 2].map(pickup);

