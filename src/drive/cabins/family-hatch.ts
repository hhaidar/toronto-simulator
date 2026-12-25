/** The hatchback: small and cheerful. A round dashboard with a painted band, round vents, a radio with knobs, one big dial with a small one beside it, and a stick to change gears by hand. */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import type { Cabin } from '../../models/vehicles/kit/cabins.ts';
import type { Room } from '../cabins.ts';
import { at, C, DIAL, mix } from '../cockpit.ts';
import { HULL, within } from './family-hull.ts';
import { bead, brick, eye, F, gauge, keys, knob, pillow, plate, ring, rod, sign, stitches, tile, turned, words } from './family-parts.ts';
import { across, bent, buckles, type Cloth, column, type Cut, doors, flat, frame, hood, lid, measure, mirror, pedals, type Room3, seating, sheet, spine, under, windows } from './family-shell.ts';
import { hatchWheel } from './family-wheels.ts';

/** The needles have one length, so the small dial is mostly hidden behind the big one, as on two coins. */
const dials = (c: Cabin): V3[] => { const s = measure(c); return [[-s.hx - 0.092, s.dy - 0.034, s.dz + 0.03], [-s.hx + 0.03, s.dy - 0.02, s.dz + 0.036]]; };

function dashboard(g: Geo, s: Room3): void {
  const xs = across(s.X, 40), d = (x: number): number => -0.02 * Math.pow(Math.abs(x) / s.X, 3), up = (l: readonly V2[]) => (x: number): V2[] => l.map(([y, z]) => [y + d(x), z]);
  sheet(g, s, xs, F.coal, up([[-0.056, -0.012], [-0.055, 0.004], [-0.047, 0.016], [-0.03, 0.0235], [-0.01, 0.021], [0.007, 0.01], [0.0175, -0.01], [0.0225, -0.04], [0.024, -0.1], [0.021, -0.2], [0.011, -0.32], [0, -s.wide + 0.02]])); under(g, s, xs);
  sheet(g, s, xs, F.teal, up([[-0.13, -0.008], [-0.1285, 0.008], [-0.12, 0.0165], [-0.105, 0.0205], [-0.082, 0.0205], [-0.067, 0.016], [-0.058, 0.007], [-0.056, -0.012]])); sheet(g, s, xs, C.satin, up([[-0.1345, -0.008], [-0.1345, 0.0085], [-0.1325, 0.011], [-0.13, 0.0085], [-0.13, -0.008]]));
  const LOW: V2[] = [[-0.52, -0.3], [-0.4, -0.16], [-0.32, -0.07], [-0.26, -0.025], [-0.21, -0.004], [-0.16, 0.004], [-0.137, 0.002], [-0.1345, -0.008]]; sheet(g, s, across(s.X, 24), C.hard, () => LOW);
  for (const x of [-s.X + 0.105, s.X - 0.105]) { const [a, b, c] = bent(s, x, -0.048 + d(x), 0.024), m = at(a, b, c, -0.12, -Math.sign(x) * 0.22); turned(g, m, 0, 0, [[0.056, -0.05], [0.055, -0.004], [0.05, 0.001], [0.046, 0.001]], 32, F.coal); eye(g, m4.mul(m, m4.translate(0, 0, 0.002)), 0.038, C.satin, C.hard, 0.25); }
  { const m = lid(g, s, LOW, 0.23, 0.68, -0.3, -0.165); pillow(g, m, 0, 0, 0.002, 0.08, 0.02, 0.014, C.soft, { e: 0.6, seg: 16, rings: 5, from: 0 }); }
}
/** The middle: a rounded shield with vents, radio, and three rows for the air. */
function centre(g: Geo, s: Room3): void {
  const m = at(0, s.dy - 0.085, s.dz + 0.03, -0.12); pillow(g, m, 0, -0.045, -0.03, 0.3, 0.3, 0.1, F.coal, { e: 0.4, f: 0.32, seg: 36, rings: 6, from: -0.2 }); const f = m4.mul(m, m4.translate(0, 0, 0.0195));
  for (const x of [-0.066, 0.066]) { const v = m4.mul(f, m4.translate(x, 0.056, 0.001)); eye(g, v, 0.0325, C.satin, C.hard, x < 0 ? 0.15 : 0.3); } { const k = m4.mul(f, m4.translate(0, 0.058, 0.002)); turned(g, k, 0, 0, [[0.0135, 0], [0.013, 0.005], [0.011, 0.0065], [0, 0.006]], 20, C.red); sign(g, k, 0, 0, 0.013, 'hazard', C.lit, 0.0068); }
  { const r = m4.mul(f, m4.translate(0, -0.024, 0.0035)); plate(g, r, 0, 0, 0.226, 0.08, 0.014, C.face, 0); ring(g, r, 0, 0, 0.226, 0.08, 0.014, bead(0.003, 0.003), F.coal, 4); plate(g, r, 0, 0.018, 0.128, 0.026, 0.004, F.panel, 0.0008); words(g, r, 'FM', -0.052, 0.022, 0.0072, F.amber, 0.0014); words(g, r, '101.3', 0.004, 0.018, 0.0145, F.amber, 0.0014); words(g, r, 'ST', 0.052, 0.022, 0.0062, F.amber, 0.0014); for (const x of [-0.092, 0.092]) knob(g, m4.mul(r, m4.translate(x, 0.002, 0.001)), 0, 0, 0.0145, 0.018, C.soft, C.satin, x < 0 ? 0.9 : -0.2);
    for (let i = 0; i < 6; i++) { const u = (i - 2.5) * 0.0215; brick(g, r, u, -0.01, 0.002, 0.0185, 0.012, 0.006, 0.0014, C.hard); words(g, r, String(i + 1), u, -0.01, 0.0058, F.amber, 0.0055); } keys(g, m4.mul(r, m4.translate(0, -0.027, 0.002)), 0, 0, 0.029, 0.011, 0.0325, ['note', 'phone', 'play', 'up'], C.hard, { deep: 0.003, size: 0.007, lit: F.amber }); }
  { const r = m4.mul(f, m4.translate(0, -0.112, 0.004)); turned(g, r, 0, 0, [[0.034, -0.006], [0.0335, 0.006], [0.031, 0.008], [0.028, 0.008]], 32, C.satin); knob(g, r, 0, 0, 0.0235, 0.02, C.soft, F.teal, 0.8); for (let i = 0; i < 9; i++) { const a = Math.PI * (1.2 - (1.4 * i) / 8); tile(g, r, Math.cos(a) * 0.0385, Math.sin(a) * 0.0385, 0.0028, 0.0028, i < 4 ? C.route : C.redline, 0.0012); } for (const x of [-1, 1]) for (const v of [0.011, -0.012]) { pillow(g, r, x * 0.079, v, 0, 0.06, 0.018, 0.012, C.hard, { e: 0.6, seg: 16, rings: 4, from: 0 }); sign(g, r, x * 0.079, v, 0.0095, x < 0 ? (v > 0 ? 'glass' : 'fan') : v > 0 ? 'snow' : 'ring', C.mark, 0.0068); } }
}
function console(g: Geo, s: Room3): void {
  const y = s.hy + 0.0, z = s.dz; spine(g, s.floor, [[s.hz + 0.34, y - 0.12, 0.08], [s.hz + 0.32, y - 0.05, 0.088], [z + 0.33, y - 0.045, 0.09], [z + 0.26, y, 0.098], [z + 0.12, y + 0.03, 0.104], [z + 0.06, y + 0.1, 0.112], [z + 0.0, s.dy - 0.24, 0.12]], C.hard, 0.03); buckles(g, s, 0.118);
  { // gaiter and stick
    const m = flat(0, y + 0.02, z + 0.2, 0.13); ring(g, m, 0, 0, 0.1, 0.12, 0.045, bead(0.007, 0.006), F.teal, 7); pillow(g, m, 0, 0, 0, 0.1, 0.12, 0.05, F.grip, { e: 0.8, f: 0.7, seg: 22, rings: 5, from: 0 }); turned(g, m, 0, 0, [[0.044, 0.012], [0.046, 0.018], [0.035, 0.024], [0.037, 0.031], [0.026, 0.037], [0.028, 0.044], [0.018, 0.052], [0.014, 0.066]], 22, F.grip); const l = m4.mul(m, at(0, 0, 0, 0.12, -0.12)); rod(g, l, [[0, 0, 0.05], [0, 0, 0.118]], 0.0055, C.satin, 12); turned(g, l, 0, 0, [[0.012, 0.108], [0.019, 0.116], [0.0245, 0.13], [0.0235, 0.144], [0.0175, 0.153], [0.0165, 0.1535]], 26, F.coal); turned(g, l, 0, 0, [[0.0165, 0.1535], [0.012, 0.1555], [0, 0.1562]], 24, F.teal);
    for (const x of [-0.0055, 0, 0.0055]) tile(g, l, x, 0, 0.0009, 0.013, C.lit, 0.1575); tile(g, l, 0, 0, 0.0115, 0.0009, C.lit, 0.1575); (['1', '3', '5', '2', '4', 'R'] as const).forEach((c, i) => words(g, l, c, ((i % 3) - 1) * 0.0055, i < 3 ? 0.0092 : -0.0092, 0.0034, C.lit, 0.1575));
  }
  { const m = flat(0, y - 0.043, z + 0.4); turned(g, m, 0, 0.012, [[0.041, 0], [0.041, 0.004], [0.0375, 0.0045], [0.036, 0.001]], 26, C.satin); turned(g, m, 0, 0.012, [[0.037, 0.0012], [0, 0.0012]], 22, C.gap); const p: V3 = [0.035, y - 0.02, z + 0.63]; rod(g, m4.identity(), [[p[0], p[1] - 0.05, p[2]], [p[0], p[1] + 0.02, p[2] - 0.05], [p[0], p[1] + 0.05, p[2] - 0.18]], (t) => mix(0.012, 0.0145, t), F.grip, 12); rod(g, m4.identity(), [[p[0], p[1] + 0.05, p[2] - 0.18], [p[0], p[1] + 0.054, p[2] - 0.2]], 0.0075, C.satin, 10); }
}
/** Small slanting dashes in two colours on grey, in rows. */
const pattern = (g: Geo, m: number[], w: number, h: number): void => { const nu = Math.floor(w / 0.05), nv = Math.floor(h / 0.042); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u = (i + 0.5 + (j & 1 ? 0.25 : -0.25)) * (w / nu) - w / 2, v = (j + 0.5) * (h / nv) - h / 2, k = m4.mul(m, at(u, v, 0.0125)), t = m4.mul(k, m4.rotZ(j & 1 ? 0.6 : -0.6)); tile(g, t, 0, 0, 0.02, 0.0048, (i + j) % 3 ? F.teal : F.pale, 0); } };
export const HATCH: Room = {
  body(c) {
    const g = new Geo(), s = measure(c), cut: Cut = { top: F.coal, insert: C.hard, arm: C.hard, low: C.hard, band: F.teal, bandAt: [0.15, 0.085], roof: F.felt, post: F.felt, belt: C.soft, carpet: C.dark, out: 0.06, metal: C.satin }, cloth: Cloth = { side: F.coal, mid: F.ash, flutes: 1, way: 'h', on: pattern, seam: F.teal };
    dashboard(g, s); centre(g, s); console(g, s); doors(g, s, cut); windows(g, s, { z: s.dz + 0.33, out: 0.06, y: s.hy + 0.2, base: C.soft, key: C.hard }); frame(g, s, 'hatch', cut, { lamp: F.pale }); mirror(g, s, 0.21, 0.056, 0.026, true);
    { // instruments
      const [a, b] = dials(c) as [V3, V3]; hood(g, -s.hx - 0.018, s.dy - 0.026, s.dz + 0.028, { w: 0.139, h: 0.094, low: 0.075, p: 0.82, out: 0.05, deep: 0.16, mat: F.coal, lip: F.teal, wall: 0.01 }); gauge(g, a, 0.046, { end: 7.906, step: 2, small: 1, red: 6.7, unit: '', size: 0.0085, bezel: C.satin }); gauge(g, b, 0.066, { end: 240, step: 40, small: 10, unit: 'KM/H', size: 0.0105, bezel: C.satin });
      const m = at(...b, DIAL - Math.PI / 2); plate(g, m, 0, -0.045, 0.036, 0.011, 0.002, F.panel, 0.001); words(g, m, '64210', 0, -0.045, 0.0062, F.amber, 0.0016);
    }
    column(g, s, C.soft, C.soft, { key: true }); pedals(g, s, true); seating(g, s, cloth, { carpet: C.dark, shelf: C.dark, mats: F.rubber });
    { const M = at(0.03, s.dy + 0.0405, s.dz - 0.15, -0.12, 0.3); for (const q of [-1, 1]) { const m = m4.mul(M, at(q * 0.033, 0, 0, 0, q * 0.1)); ring(g, m, 0, 0, 0.052, 0.034, 0.013, bead(0.0024, 0.002), F.bead, 6); plate(g, m, 0, 0, 0.052, 0.034, 0.013, C.gloss, 0, 6); rod(g, M, [[q * 0.062, 0.009, -0.004], [q * 0.066, 0.008, -0.014], [q * 0.066, 0.004, -0.075], [q * 0.064, -0.012, -0.12]], 0.0019, F.bead, 6); } rod(g, M, [[-0.007, 0.002, 0.001], [0, 0.006, 0.002], [0.007, 0.002, 0.001]], 0.0019, F.bead, 6); } // sunglasses left on top
    stitches(g, [[-0.1, s.dy - 0.33, s.dz + 0.02], [0.1, s.dy - 0.33, s.dz + 0.02]], [0, 0, 1], F.teal); return within(g, HULL.hatch, C.gap);
  },
  wheel: hatchWheel, dials,
};
