/** The old compact of 2005: tall and upright, grey-beige plastic that the sun has bleached, dials deep in silver rings, a radio with green figures, three knobs for the heater, and the selector high up on the middle. */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import type { Cabin } from '../../models/vehicles/kit/cabins.ts';
import type { Room } from '../cabins.ts';
import { at, C, DIAL, mix } from '../cockpit.ts';
import { HULL, within } from './family-hull.ts';
import { arc, bead, brick, F, gauge, keys, knob, louvre, pillow, plate, ring, rod, sign, tile, turned, words } from './family-parts.ts';
import { across, bent, buckles, type Cloth, column, type Cut, doors, flat, frame, hood, lid, measure, mirror, pedals, type Room3, seating, sheet, spine, under, windows } from './family-shell.ts';
import { tallWheel } from './family-wheels.ts';

const dials = (c: Cabin): V3[] => { const s = measure(c); return [-0.08, 0.08].map((x): V3 => [-s.hx + x, s.dy + 0.022, s.dz + 0.03]); };
/** Pose of the face of the middle. */ const face = (s: Room3): number[] => at(0, s.dy - 0.075, s.dz + 0.066, -0.1);

function dashboard(g: Geo, s: Room3): void {
  const xs = across(s.X, 36), d = (x: number): number => -0.014 * Math.pow(Math.abs(x) / s.X, 4), up = (l: readonly V2[]) => (x: number): V2[] => l.map(([y, z]) => [y + d(x), z]);
  sheet(g, s, xs, F.dusty, up([[-0.104, 0.008], [-0.103, 0.022], [-0.095, 0.026], [-0.05, 0.02], [-0.02, 0.014], [-0.005, 0.005], [0.004, -0.012], [0.008, -0.04], [0.011, -0.12], [0.012, -0.26], [0.008, -0.38], [0, -s.wide + 0.02]])); under(g, s, xs); sheet(g, s, across(s.X, 16), C.gap, up([[-0.11, 0.008], [-0.104, 0.008]]));
  const LOW: V2[] = [[-0.52, -0.28], [-0.43, -0.15], [-0.35, -0.055], [-0.31, -0.012], [-0.27, 0.01], [-0.2, 0.021], [-0.13, 0.026], [-0.113, 0.024], [-0.11, 0.008]]; sheet(g, s, xs, F.faded, up(LOW));
  for (const x of [-s.X + 0.105, s.X - 0.105]) { const [a, b, c] = bent(s, x, -0.055 + d(x), 0.022), m = at(a, b, c, -0.12, -Math.sign(x) * 0.14); brick(g, m, 0, 0, -0.012, 0.125, 0.07, 0.03, 0.01, F.dusty); louvre(g, m4.mul(m, m4.translate(0, 0, 0.0045)), 0.104, 0.05, 4, C.hard, C.hard, C.soft); }
  { const m = lid(g, s, LOW, 0.21, 0.67, -0.3, -0.135); brick(g, m, 0, 0, 0.002, 0.075, 0.022, 0.01, 0.004, F.dusty); turned(g, m, 0.055, 0, [[0.006, 0.001], [0.0055, 0.004], [0, 0.004]], 14, C.satin); } // glove box
  // screws of the panel under the column, a lever for the bonnet, a little tray that has lost its lid
  { const m = lid(g, s, LOW, -s.hx - 0.19, -s.hx + 0.19, -0.3, -0.16, 0.014); for (const x of [-0.17, 0.17]) turned(g, m, x, 0, [[0.005, 0], [0.004, 0.0015], [0, 0.0005]], 10, C.gap); }
}
function centre(g: Geo, s: Room3): void {
  const m = face(s); pillow(g, m, 0, -0.045, -0.055, 0.292, 0.37, 0.13, F.dusty, { e: 0.22, f: 0.25, seg: 36, rings: 5, from: -0.1 }); const f = m4.mul(m, m4.translate(0, 0, 0.0105)); plate(g, f, 0, -0.03, 0.244, 0.3, 0.02, F.ash, 0.0005); ring(g, f, 0, -0.03, 0.244, 0.3, 0.02, bead(0.003, 0.002), C.gap, 4);
  for (const x of [-0.06, 0.06]) louvre(g, m4.mul(f, m4.translate(x, 0.082, 0.004)), 0.1, 0.05, 4, C.hard, C.hard, C.soft);
  { const r = m4.mul(f, m4.translate(0, 0.012, 0.003)); brick(g, r, 0, 0, 0, 0.196, 0.062, 0.012, 0.004, C.soft); const q = m4.mul(r, m4.translate(0, 0, 0.0062)); plate(g, q, 0.004, 0.013, 0.108, 0.022, 0.002, C.face, 0.0004); words(g, q, '101.3', 0.016, 0.013, 0.0135, F.green, 0.001); words(g, q, 'FM', -0.034, 0.016, 0.0065, F.green, 0.001); tile(g, q, 0, -0.004, 0.13, 0.0035, C.gap, 0.0005); for (const x of [-0.08, 0.08]) knob(g, q, x, x < 0 ? 0.004 : 0.004, 0.0125, 0.013, C.hard, C.soft, x < 0 ? 0.4 : -1); for (let i = 0; i < 6; i++) { const u = (i - 2.5) * 0.0205; brick(g, q, u, -0.0185, 0.001, 0.017, 0.0095, 0.005, 0.001, C.hard); words(g, q, String(i + 1), u, -0.0185, 0.0052, F.green, 0.0038); } }
  { const r = m4.mul(f, m4.translate(0, -0.066, 0.003)); for (const x of [-0.077, 0, 0.077]) { turned(g, r, x, 0, [[0.034, -0.002], [0.034, 0.001], [0.0275, 0.0015]], 28, C.hard); knob(g, r, x, 0, 0.0195, 0.022, F.coal, C.hard, x < 0 ? 1.1 : x > 0 ? -0.7 : 0.2); for (let i = 0; i < 8; i++) { const a = Math.PI * (1.25 - (1.5 * i) / 7), p: V2 = [x + Math.cos(a) * 0.0305, Math.sin(a) * 0.0305]; tile(g, r, ...p, 0.0026, 0.0026, x < 0 ? (i < 4 ? C.route : C.redline) : C.mark, 0.0022); } sign(g, r, x, 0.043, 0.0105, x < 0 ? 'snow' : x > 0 ? 'seat' : 'fan', C.mark, 0.0004); } keys(g, r, 0, -0.045, 0.034, 0.014, 0.04, ['glass', 'snow', 'hazard', 'glass'], C.hard, { deep: 0.003, size: 0.009 }); }
  { // the selector on a slope at the foot of the middle
    const p = m4.mul(m, at(0, -0.21, 0.035, -0.85)); brick(g, p, 0, -0.01, -0.03, 0.19, 0.15, 0.08, 0.016, F.dusty); plate(g, p, 0, -0.005, 0.12, 0.115, 0.014, C.soft, 0.0105); ring(g, p, 0, -0.005, 0.12, 0.115, 0.014, bead(0.003, 0.012), C.satin, 4); plate(g, p, -0.012, -0.005, 0.02, 0.094, 0.008, C.gap, 0.0112); ['P', 'R', 'N', 'D', '2'].forEach((c, i) => words(g, p, c, 0.022, 0.034 - i * 0.0195, 0.0075, C.mark, 0.0114)); const l = m4.mul(p, at(-0.012, -0.024, 0, 0.35)); rod(g, l, [[0, 0, 0.004], [0, 0.004, 0.06], [0, 0, 0.115]], (t) => mix(0.0075, 0.006, t), C.satin, 12); pillow(g, l, 0, -0.002, 0.132, 0.036, 0.046, 0.066, F.coal, { e: 0.75, f: 0.65, seg: 20, rings: 9 }); brick(g, l, 0.0185, -0.002, 0.134, 0.006, 0.016, 0.02, 0.002, C.satin);
  }
}
function console(g: Geo, s: Room3): void { // low, so that one can climb across: a tray, two cups, the hand brake
  const y = s.floor + 0.17; spine(g, s.floor, [[s.hz + 0.5, y - 0.03, 0.085], [s.hz + 0.46, y + 0.02, 0.09], [s.dz + 0.3, y, 0.09], [s.dz + 0.06, y - 0.03, 0.1]], F.faded, 0.026); buckles(g, s, 0.125); const m = flat(0, y + 0.004, s.dz + 0.34, 0.03); for (const v of [-0.045, 0.045]) { turned(g, m, 0, v, [[0.041, 0], [0.041, 0.006], [0.037, 0.0065], [0.036, 0.002]], 22, F.dusty); turned(g, m, 0, v, [[0.037, 0.0022], [0, 0.0022]], 20, C.gap); }
  for (const [u, v, r, k] of [[-0.012, 0.054, 0.0135, C.satin], [0.01, 0.04, 0.012, F.bead], [0.012, 0.062, 0.0095, C.satin]] as const) turned(g, m, u, v, [[r, 0.0024], [r, 0.0042], [0, 0.0042]], 16, k); // coins
  rod(g, m4.identity(), [[0.03, y - 0.02, s.hz + 0.2], [0.03, y + 0.05, s.hz + 0.12], [0.03, y + 0.09, s.hz - 0.03]], (t) => mix(0.012, 0.0145, t), F.coal, 12); brick(g, flat(0, y + 0.03, s.hz + 0.3), 0, 0, 0, 0.14, 0.2, 0.05, 0.012, F.dusty);
}
export const TALL: Room = {
  body(c) {
    const g = new Geo(), s = measure(c), cut: Cut = { top: F.dusty, insert: F.worn, arm: F.faded, low: F.faded, roof: C.lining, post: F.faded, belt: C.hard, carpet: C.hard, out: 0.055, metal: C.satin, grille: F.dusty, bandAt: [0.1, 0.09] };
    const patch = (h: Geo, m: number[], w: number, d: number): void => { for (let i = -3; i <= 3; i++) tile(h, m, i * w * 0.14, 0, 0.0022, d * 0.96, i % 2 ? F.dusty : C.hard, 0.0135); }, cloth: Cloth = { side: F.worn, mid: C.weave, flutes: 1, way: 'h', on: patch };
    dashboard(g, s); centre(g, s); console(g, s); doors(g, s, cut); windows(g, s, { z: s.dz + 0.3, out: 0.055, y: s.hy + 0.2, base: F.dusty, key: F.dusty, crank: true }); frame(g, s, 'tallhatch', cut, { lamp: F.faded, visor: F.faded }); const M = mirror(g, s, 0.215, 0.055, 0.012, true);
    { // instruments: two wells with silver rings and a small window for the mileage between them
      const p = dials(c), y = p[0]![1], z = p[0]![2], m = at(-s.hx, y, z, DIAL - Math.PI / 2); hood(g, -s.hx, y, z, { w: 0.18, h: 0.1, low: 0.09, p: 0.45, out: 0.046, deep: 0.19, mat: F.dusty, wall: 0.013, drop: 0.022 }); for (const [i, q] of p.entries()) { gauge(g, q, 0.052, { end: i ? 200 : 7.906, step: i ? 20 : 1, small: i ? 10 : 0.5, red: i ? undefined : 6.7, unit: i ? 'KM/H' : '', size: i ? 0.0078 : 0.009, deep: 0.022, bezel: C.satin }); }
      plate(g, m, 0, -0.034, 0.034, 0.012, 0.002, C.face, 0.001); words(g, m, '187402', 0, -0.034, 0.0058, F.green, 0.0016); sign(g, m, 0, 0.03, 0.008, 'seat', C.redline, 0.0014);
    }
    column(g, s, F.dusty, F.coal, { key: true, ends: F.coal }); pedals(g, s, false); seating(g, s, cloth, { carpet: C.hard, shelf: C.dark, mats: F.rubber, low: true });
    { // the slip of the parking machine on the dashboard, a pen beside it, something that smells on the mirror
      const m = flat(0.02, s.dy + 0.0135, s.dz - 0.17, 0.03), q = m4.mul(m, m4.rotZ(-0.16)); g.use(F.paper); const rows: V3[][] = [0, 0.3, 0.7, 1].map((v) => Array.from({ length: 7 }, (_, i): V3 => { const u = i / 6; return [(u - 0.5) * 0.062, (v - 0.5) * 0.112, 0.001 + 0.007 * Math.pow(2 * u - 1, 2)]; })); g.append(new Geo().use(F.paper).loft(rows), q); words(g, q, 'PAID', 0, 0.038, 0.0095, C.gap, 0.0035); for (let i = 0; i < 5; i++) tile(g, q, -0.004 + (i % 2) * 0.006, 0.02 - i * 0.012, 0.03 - (i % 3) * 0.006, 0.0032, C.hard, 0.0035);
      rod(g, m, [[0.07, -0.05, 0.004], [0.11, 0.06, 0.004]], 0.0036, C.route, 8); const a = m4.point(M, [0, 0.022, -0.036]); rod(g, m4.identity(), [a, [a[0], a[1] - 0.088, a[2]]], 0.0007, C.hard, 4); const t = at(a[0], a[1] - 0.112, a[2], 0, -0.35); for (const e of [1, -1]) { const k = e > 0 ? t : m4.mul(t, m4.rotY(Math.PI)); turned(g, k, 0, 0, [[0.025, 0], [0.0245, 0.0008], [0, 0.0008]], 28, F.dusty); arc(g, k, 0, 0, 0.0195, 0, 2 * Math.PI, 0.0012, F.paper, 0.0014, 28); for (let i = 0; i < 3; i++) { const q = m4.mul(k, m4.rotZ((i * 2 * Math.PI) / 3)); turned(g, q, 0, 0.0085, [[0.0052, 0.0014], [0, 0.0016]], 12, F.teal); } } // a round card that smells of something
    }
    return within(g, HULL.tallhatch, C.gap);
  },
  wheel: tallWheel, dials,
};
