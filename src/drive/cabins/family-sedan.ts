/** The sedan: a dashboard as wide as the car with one long line of vents, black above and warm grey below, and a tablet that stands on top of it. */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import type { Cabin } from '../../models/vehicles/kit/cabins.ts';
import type { Room } from '../cabins.ts';
import { at, C, DIAL, mix } from '../cockpit.ts';
import { HULL, within } from './family-hull.ts';
import { bead, brick, coffee, F, gauge, keys, knob, pillow, plate, ring, rod, sign, stitches, tile, turned, words } from './family-parts.ts';
import { across, bent, buckles, type Cloth, column, type Cut, doors, flat, frame, hood, lid, measure, mirror, pedals, type Room3, seating, sheet, spine, under, windows } from './family-shell.ts';
import { sedanWheel } from './family-wheels.ts';

const dials = (c: Cabin): V3[] => { const s = measure(c); return [-0.084, 0.084].map((x): V3 => [-s.hx + x, s.dy - 0.043, s.dz + 0.024]); };
/** The tablet: its pose, width and height; the map takes what the column of buttons on the left leaves. */
const TAB = { w: 0.236, h: 0.126, side: 0.027 }, tab = (s: Room3): number[] => at(0, s.dy + 0.027, s.dz + 0.026, -0.17, -0.12);

function dashboard(g: Geo, s: Room3): void {
  const xs = across(s.X, 40), d = (x: number): number => -0.012 * Math.pow(Math.abs(x) / s.X, 4), up = (l: readonly V2[]) => (x: number): V2[] => l.map(([y, z]) => [y + d(x), z]), line = (y: number, z: number): V3[] => Array.from({ length: 41 }, (_, i) => { const x = mix(-s.X + 0.03, s.X - 0.03, i / 40); return bent(s, x, y + d(x), z); });
  sheet(g, s, xs, F.coal, up([[-0.034, -0.018], [-0.034, -0.001], [-0.031, 0.0045], [-0.02, 0.008], [-0.008, 0.0065], [0.001, 0.0], [0.006, -0.012], [0.009, -0.03], [0.013, -0.1], [0.015, -0.25], [0.01, -0.4], [0, -s.wide + 0.02]])); under(g, s, xs); stitches(g, line(0.0094, -0.031), [0, 0.99, 0.12]);
  sheet(g, s, across(s.X, 16), C.gap, up([[-0.067, -0.017], [-0.034, -0.017]])); for (const y of [-0.0585, -0.05, -0.0415]) sheet(g, s, across(s.X, 24), C.hard, up([[y - 0.0016, -0.012], [y, -0.001], [y + 0.0016, -0.006]]));
  for (const x of [-s.X + 0.15, -0.066, 0.066, s.X - 0.15]) { const [a, b, c] = bent(s, x, -0.05 + d(x), -0.004), m = at(a, b, c, 0, -Math.sign(x) * 0.12 * Math.pow(Math.abs(x) / s.X, 3)); for (let i = -2; i <= 2; i++) brick(g, m, i * 0.022, 0, -0.006, 0.0018, 0.032, 0.008, 0.0006, C.soft); for (const q of [-1, 1]) brick(g, m, q * 0.062, 0, -0.005, 0.0024, 0.029, 0.01, 0.001, C.hard); brick(g, m, 0.012, 0, 0.001, 0.014, 0.009, 0.008, 0.0025, C.satin); }
  sheet(g, s, xs, C.satin, up([[-0.0735, -0.012], [-0.0735, 0.003], [-0.072, 0.0055], [-0.069, 0.0055], [-0.067, 0.003], [-0.067, -0.017]])); sheet(g, s, xs, F.warm, up([[-0.158, -0.014], [-0.156, 0.0], [-0.143, 0.01], [-0.118, 0.0145], [-0.092, 0.01], [-0.077, 0.002], [-0.0735, -0.008]])); for (const [y, z] of [[-0.0865, 0.0076], [-0.0915, 0.0098]] as const) stitches(g, line(y, z), [0, 0.35, 0.94], F.coal);
  const LOW: V2[] = [[-0.52, -0.3], [-0.4, -0.15], [-0.3, -0.045], [-0.25, -0.012], [-0.215, 0.002], [-0.178, 0.002], [-0.163, -0.004], [-0.158, -0.014]]; sheet(g, s, across(s.X, 24), F.ash, () => LOW);
  brick(g, lid(g, s, LOW, 0.2, 0.69, -0.31, -0.176, 0.02), 0, 0, 0.003, 0.1, 0.013, 0.009, 0.003, C.satin); // glove box
}
function centre(g: Geo, s: Room3): void {
  { const m = tab(s), { w, h, side } = TAB; brick(g, m, 0, 0, -0.007, w + 0.014, h + 0.014, 0.013, 0.005, C.face); tile(g, m, 0, 0, w, h, F.panel, 0.0006); (['home', 'note', 'phone', 'up', 'seat'] as const).forEach((k, i) => sign(g, m, -w / 2 + side / 2, h * (0.38 - i * 0.19), 0.0105, k, i === 3 ? C.route : C.lit, 0.0014)); brick(g, at(0, s.dy - 0.01, s.dz + 0.012, -0.17, -0.12), 0, 0, 0, 0.09, 0.06, 0.02, 0.006, C.soft); }
  { const m = at(0, s.dy - 0.118, s.dz + 0.022, -0.14); pillow(g, m, 0, 0, -0.008, 0.29, 0.07, 0.03, C.face, { e: 0.25, f: 0.3, seg: 28, rings: 4, from: 0 }); ring(g, m, 0, 0, 0.283, 0.063, 0.012, bead(0.003, 0.0065), C.satin, 4); for (const x of [-0.114, 0.114]) knob(g, m4.mul(m, m4.translate(x, 0, 0.007)), 0, 0, 0.0195, 0.02, C.satin, C.soft, x < 0 ? 0.7 : -0.4); for (const x of [-0.07, 0.07]) words(g, m, '21.0°', x, 0.012, 0.0115, C.lit, 0.0078);
    for (let i = 0; i < 6; i++) tile(g, m, -0.022 + i * 0.0088, 0.012, 0.0055, 0.003 + i * 0.0022, i < 3 ? C.lit : C.street, 0.0078); keys(g, m4.mul(m, m4.translate(0, -0.014, 0.0065)), 0, 0, 0.0265, 0.0165, 0.0285, ['seat', 'glass', 'fan', 'snow', 'ring', 'seat'], C.soft, { deep: 0.0028, size: 0.0095 }); }
  { const m = at(0, s.dy - 0.215, s.dz + 0.018, -0.1); brick(g, m, 0, -0.035, -0.055, 0.25, 0.17, 0.12, 0.014, F.ash); plate(g, m, 0, 0.004, 0.2, 0.052, 0.012, C.gap, 0.0056); ring(g, m, 0, 0.004, 0.2, 0.052, 0.012, bead(0.004, 0.009), F.coal, 4); keys(g, m4.mul(m, m4.translate(-0.06, 0.004, 0.007)), 0, 0, 0.012, 0.007, 0.02, ['', ''], C.face, { deep: 0.001 }); }
}
function console(g: Geo, s: Room3): void {
  const y = s.hy - 0.012, z = s.dz; spine(g, s.floor, [[s.hz + 0.36, y - 0.08, 0.104], [s.hz + 0.34, y, 0.108], [z + 0.17, y + 0.004, 0.108], [z + 0.1, y + 0.04, 0.11], [z + 0.045, y + 0.12, 0.115], [z + 0.0, s.dy - 0.27, 0.12]], F.ash); buckles(g, s, 0.125);
  { const m = flat(0, y + 0.006, z + 0.235); plate(g, m, 0, 0.0, 0.17, 0.115, 0.02, C.face, 0.001); ring(g, m, 0, 0, 0.17, 0.115, 0.02, bead(0.004, 0.005), C.satin, 5); plate(g, m, -0.028, 0.0, 0.03, 0.092, 0.012, C.gap, 0.0016); ['P', 'R', 'N', 'D'].forEach((c, i) => words(g, m, c, -0.052, 0.032 - i * 0.0205, 0.007, C.mark, 0.0024)); (['lock', 'ring', 'up'] as const).forEach((k, i) => keys(g, m4.mul(m, m4.translate(0.048, 0.028 - i * 0.024, 0.002)), 0, 0, 0.032, 0.018, 0, [k], C.soft, { size: 0.01 }));
    const l = m4.mul(m, at(-0.028, -0.012, 0, 0.16)); rod(g, l, [[0, 0, -0.01], [0, 0, 0.05]], (t) => mix(0.0085, 0.0065, t), C.satin, 12); pillow(g, l, 0, -0.002, 0.074, 0.043, 0.058, 0.062, F.grip, { e: 0.7, f: 0.65, seg: 20, rings: 9 }); pillow(g, l, 0, -0.002, 0.094, 0.03, 0.044, 0.026, C.satin, { e: 0.7, f: 0.6, seg: 18, from: 0, rings: 5 }); }
  { const m = flat(0, y + 0.006, z + 0.392); ring(g, m, 0, 0, 0.1, 0.182, 0.03, bead(0.006, 0.004), F.coal, 5); plate(g, m, 0, 0, 0.1, 0.182, 0.03, F.coal, 0.0005); for (const v of [-0.045, 0.045]) { turned(g, m, 0, v, [[0.0405, 0.0012], [0.0405, 0.0035], [0.037, 0.0035], [0.0355, 0.001]], 26, C.satin); turned(g, m, 0, v, [[0.0365, 0.0014], [0, 0.0014]], 24, C.gap); } coffee(g, [0, y - 0.022, z + 0.347]); }
  { const m = flat(0, y + 0.04, s.hz + 0.15); pillow(g, m, 0, 0, 0, 0.206, 0.35, 0.075, F.warm, { e: 0.25, f: 0.4, seg: 28, rings: 6, from: -0.7 }); for (const x of [-0.085, 0.085]) stitches(g, [m4.point(m, [x, -0.15, 0.0325]), m4.point(m, [x, 0.15, 0.0325])], [0, 1, 0], F.coal); }
}
export const SEDAN: Room = {
  body(c) {
    const g = new Geo(), s = measure(c), cut: Cut = { top: F.coal, insert: F.warm, arm: F.coal, low: F.ash, band: C.satin, bandAt: [0.096, 0.088], roof: F.felt, post: F.felt, belt: C.soft, carpet: C.dark, climb: 0.05, thread: F.thread }, cloth: Cloth = { side: F.coal, mid: F.warm, flutes: 9, way: 'h', seam: F.thread };
    dashboard(g, s); centre(g, s); console(g, s); doors(g, s, cut); windows(g, s, { z: s.dz + 0.33, out: 0.075, y: s.hy + 0.2, base: C.face, key: C.soft }); frame(g, s, 'sedan', cut); mirror(g, s, 0.236, 0.058, 0.016);
    { // instruments
      const p = dials(c), y = p[0]![1], z = p[0]![2], m = at(-s.hx, y, z, DIAL - Math.PI / 2); hood(g, -s.hx, y, z, { w: 0.192, h: 0.09, low: 0.066, p: 0.55, out: 0.046, deep: 0.17, mat: F.coal, wall: 0.009 }); gauge(g, p[0]!, 0.053, { end: 7.906, step: 1, small: 0.5, red: 6.7, unit: '', deep: 0.004, size: 0.0085 }); gauge(g, p[1]!, 0.053, { end: 240, step: 40, small: 10, unit: 'KM/H', deep: 0.004, size: 0.0085 });
      plate(g, m, 0, 0.004, 0.05, 0.082, 0.006, F.panel, 0.001); ring(g, m, 0, 0.004, 0.05, 0.082, 0.006, bead(0.0014, 0.0022), C.gap, 3); sign(g, m, 0, 0.03, 0.011, 'seat', C.route, 0.002); words(g, m, 'TRIP', 0, 0.013, 0.0052, C.street, 0.002); words(g, m, '12.4', 0, 0.002, 0.0085, C.lit, 0.002); tile(g, m, 0, -0.008, 0.038, 0.0006, C.street, 0.002); for (let i = 0; i < 8; i++) tile(g, m, -0.0157 + i * 0.0045, -0.0225, 0.0032, 0.006, i < 6 ? C.lit : C.street, 0.002);
    }
    column(g, s, F.coal, C.soft); pedals(g, s, false); seating(g, s, cloth, { carpet: C.dark, shelf: C.dark, mats: F.rubber }); return within(g, HULL.sedan, C.gap);
  },
  wheel: sedanWheel, dials, nav: (c) => ({ m: m4.mul(tab(measure(c)), m4.translate(TAB.side / 2, 0, 0)), w: TAB.w - TAB.side, h: TAB.h, span: 230, skin: 'auto', round: 0.003 }),
};
