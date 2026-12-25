/**
 * The hot dog cart and what is handled at it. Measures of the deck and where things lie on it: shared/stands.ts. Customers stand towards −Z. The sausages, the tongs,
 * the bottles that people take and everything else that moves are models of their own, which app/serving.ts puts where they belong.
 */
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Geo, m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { HEAD, capRim, CART, PUT, SAUCES, SPOT } from '../../shared/stands.ts';
import { badge, food } from './food-trucks.ts';
import { Kit, type PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';
import { parasol } from './vendors.ts';

const TAU = Math.PI * 2, stuff = (n: string, color: [number, number, number], rough: number, o: object = {}): number => defineMaterial(`stand.${n}`, { color, rough, noSnow: true, ...o });
/** Every second gore of the umbrella has the colour of the cart. */ const cloth = defineMaterial('stand.cloth', { color: [0.92, 0.92, 0.92], rough: 0.82, tint: true, translucent: 0.38 });
const embers = stuff('embers', [0.12, 0.05, 0.03], 0.9, { emissive: [1, 0.16, 0.02], emit: 0.14, channel: Emit.Always });
const crust = stuff('bun', [0.72, 0.44, 0.17], 0.62), crumb = stuff('crumb', [0.93, 0.84, 0.62], 0.85), skin = stuff('sausage', [1, 1, 1], 0.36, { tint: true, coat: 0.3 }), mark = stuff('char', [0.09, 0.04, 0.025], 0.7), sauce = stuff('sauce', [1, 1, 1], 0.28, { tint: true, coat: 0.4 });
const sheet = stuff('sheet', [0.94, 0.93, 0.9], 0.9, { translucent: 0.3 }), film = stuff('bag', [0.86, 0.89, 0.92], 0.22, { translucent: 0.6 }), squeeze = stuff('bottle', [1, 1, 1], 0.38, { tint: true }), rag = stuff('rag', [1, 1, 1], 0.95, { tint: true }), kale = stuff('relish', [0.2, 0.3, 0.05], 0.5), kraut = stuff('kraut', [0.82, 0.76, 0.5], 0.6), olive = stuff('olive', [0.13, 0.12, 0.05], 0.4), pepper = stuff('pepper', [0.56, 0.07, 0.03], 0.42), tint = stuff('plain', [1, 1, 1], 0.55, { tint: true });

const bottle = (k: Kit, x: number, y: number, z: number, c: number): void => { k.mat(c); if (k.near) { k.g.lathe(x, z, [[0.0, y], [0.027, y + 0.002], [0.029, y + 0.02], [0.028, y + 0.11], [0.022, y + 0.128], [0.013, y + 0.138], [0.0045, y + 0.185]], 10); } else k.box(x, y + 0.075, z, 0.05, 0.15, 0.05, 0, 'y'); };
/** Road wheel; `yaw` turns its good side, +X, outwards. */
const wheel = (k: Kit, x: number, y: number, z: number, r: number, w: number, yaw: number): void => { k.move(x, y, z, (q) => { q.mat(P.rubber).turnX([[r, -w / 2], [r, w * 0.32], [r * 0.93, w / 2], [r * 0.62, w / 2]], 22); q.mat(P.plastic).g.disc([-w / 2, 0, 0], [-1, 0, 0], r, q.seg(22)); q.mat(P.red).turnX([[r * 0.63, w * 0.47], [r * 0.55, w * 0.27], [r * 0.27, w * 0.27], [r * 0.2, w * 0.42], [0, w * 0.42]], 14); }, yaw); };

export const hotdog_cart: PropSpec = {
  lodDist: [15, 45], maxDist: 220, solid: 0.85, lights: [{ pos: [0.1, 1.98, -0.14], color: [1, 0.86, 0.66], intensity: 3.2, range: 6.5 }],
  build(k) {
    const W = CART.w * 2, D = CART.d * 2, Y0 = 0.28, Y1 = 0.92, y = CART.deck, f = -CART.d;
    k.mat(P.stainless).slab(0, Y0, Y1, 0, W, D, 0.014).box(0, Y1 + 0.012, 0, W + 0.08, 0.024, D + 0.08, 0.008); if (k.near) for (const [x, w] of [[-0.38, 0.62], [0.36, 0.7]] as const) k.box(x, 0.6, CART.d + 0.006, w, 0.5, 0.012, 0.004).mat(P.chrome).box(x, 0.8, CART.d + 0.022, 0.16, 0.014, 0.022, 0.005).mat(P.stainless); // doors behind
    for (const s of [-1, 1]) wheel(k, s * (W / 2 + 0.07), 0.25, 0.06, 0.25, 0.09, s > 0 ? 0 : Math.PI);
    k.mat(P.castIron); for (const x of [-0.6, 0.6]) k.box(x, 0.14, -0.26, 0.04, 0.28, 0.04, 0.004).box(x, 0.01, -0.26, 0.1, 0.02, 0.1, 0.004);
    // what it costs
    k.front(0, 0.58, f - 0.004, (q) => { q.mat(P.red).rect(-0.7, -0.27, 1.4, 0.54); q.mat(P.yellow).stroke([[-0.68, -0.25], [0.68, -0.25], [0.68, 0.25], [-0.68, 0.25]], 0.018, 0.004, true); q.mat(P.white); text(q, 'HOT DOGS', 0, 0.055, 0.15, { z: 0.004, align: 'c', weight: 1.35, keep: true }); if (!q.mid) return; const row = (a: string, b: string, u: number, v: number) => { q.mat(P.cream); text(q, a, u, v, 0.052, { z: 0.004, weight: 1.1, narrow: 0.8 }); q.mat(P.yellow); text(q, b, u + 0.6, v, 0.052, { z: 0.004, align: 'r', weight: 1.2 }); }; row('ALL BEEF', '$6', -0.64, -0.04); row('POLISH', '$7', -0.64, -0.125); row('ITALIAN', '$7', -0.64, -0.21); row('VEGGIE', '$6', 0.04, -0.04); row('CHIPS', '$2', 0.04, -0.125); row('COLD POP', '$2', 0.04, -0.21); });
    if (k.mid) for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * (W / 2 + 0.003), 0.62, 0), m4.rotY((s * Math.PI) / 2)), (q) => { q.mat(P.white).rect(-0.29, -0.05, 0.58, 0.3); if (s < 0) food(q, 'dog', 0, 0.1, 0.24, 0.003); else { badge(q, -0.15, 0.1, 0.115, 0.003); food(q, 'dog', 0.12, 0.1, 0.15, 0.003); } });
    shelf(k); deck(k);
    // behind it: gas, cooler, the bar to push it by
    k.mat(P.white).turn(0.62, 0.5, [[0.1, 0.02], [0.15, 0.06], [0.152, 0.3], [0.11, 0.37], [0.05, 0.385], [0, 0.4]], 14); if (k.near) k.torus([0.62, 0.43, 0.5], [0, 1, 0], 0.075, 0.008, 12, 4).mat(P.castIron).cyl([0.62, 0.39, 0.5], [0.62, 0.45, 0.5], 0.022, 0.018, 8).mat(P.rubber).tube([[0.62, 0.44, 0.48], [0.56, 0.47, 0.42], [0.52, 0.55, 0.36], [0.5, 0.62, 0.33]], 0.009, 5);
    k.mat(P.blue).slab(-0.86, 0, 0.32, 0.58, 0.54, 0.34, 0.02); k.mat(P.white).slab(-0.86, 0.32, 0.385, 0.58, 0.56, 0.36, 0.02); if (k.near) { k.mat(P.grey).box(-0.86, 0.35, 0.765, 0.1, 0.03, 0.02, 0.004); k.mat(P.boxWhite).box(-0.86, 0.4, 0.58, 0.3, 0.02, 0.2, 0.004); }
    if (k.mid) for (const s of [-1, 1]) k.mat(P.stainless).tube([[s * 0.72, 0.8, 0.3], [s * 0.72, 0.8, 0.42], [s * 0.72, 0.8, 0.44]], 0.012, 5);
    // umbrella and lamp
    k.mat(P.stainless).cyl([0.1, y, -0.14], [0.1, 2.5, -0.14], 0.018, 0.018, 9, false); if (k.near) k.mat(P.castIron).cyl([0.1, y, -0.14], [0.1, y + 0.1, -0.14], 0.032, 0.028, 10); k.move(0.1, 0, -0.06, (q) => parasol(q, { r: 1.2, y0: 2.12, y1: 2.5, n: 8, cloth: [cloth, P.clothCream], frill: 0.13 })); k.mat(P.white).ball([0.1, 2.53, -0.06], 0.03, 9, 6);
    if (k.mid) k.mat(P.charcoal).cyl([0.1, 2.02, -0.14], [0.1, 2.07, -0.14], 0.05, 0.035, 10).mat(P.led).cyl([0.1, 1.95, -0.14], [0.1, 2.02, -0.14], 0.035, 0.045, 10);
    // an open bin for napkins and paper
    const [bx, bz] = SPOT.bin; k.mat(P.greyGreen).turn(bx, bz, [[0.17, 0], [0.205, 0.7], [0.215, 0.705], [0.215, 0.73], [0.195, 0.735]], 16); k.mat(P.black).turn(bx, bz, [[0.222, 0.62], [0.222, 0.742], [0.19, 0.744], [0.18, 0.6], [0, 0.56]], 16); if (k.near) { const r = rng(8); k.mat(sheet); for (let i = 0; i < 7; i++) k.ball([bx + (r() - 0.5) * 0.22, 0.6 + r() * 0.05, bz + (r() - 0.5) * 0.22], [0.035 + r() * 0.02, 0.025, 0.03 + r() * 0.02], 5, 4); k.mat(P.red).cyl([bx - 0.05, 0.62, bz + 0.05], [bx - 0.01, 0.7, bz + 0.09], 0.03, 0.032, 9); }
  },
};

/** The shelf towards the customers: bottles, five tubs with a spoon in each, napkins. The first two bottles are models of their own. */
function shelf(k: Kit): void {
  const W = CART.w * 2, z = -CART.d - 0.12, y = CART.shelf; k.mat(P.stainless).box(0, y - 0.009, z, W * 0.94, 0.018, 0.22, 0.005); if (k.near) for (const x of [-0.6, 0.6]) k.tube([[x, y - 0.02, z - 0.09], [x, y - 0.2, -CART.d]], 0.008, 5);
  if (!k.mid) { k.mat(P.red).box(0.42, y + 0.07, z, 0.3, 0.14, 0.06, 0, 'y'); k.mat(P.white).box(-0.3, y + 0.035, z, 0.66, 0.07, 0.16, 0, 'y'); return; }
  bottle(k, 0.5, y, z + 0.02, P.green); bottle(k, 0.58, y, z - 0.02, P.white); if (k.near) { k.mat(P.red).cyl([0.655, y, z + 0.03], [0.655, y + 0.12, z + 0.03], 0.022, 0.022, 9).mat(P.green).cyl([0.655, y + 0.12, z + 0.03], [0.655, y + 0.15, z + 0.03], 0.011, 0.009, 8); } else for (const [i, s] of SAUCES.entries()) bottle(k, s[0], s[1], s[2], i ? P.yellow : P.red);
  k.mat(P.white).box(-0.34, y + 0.032, z, 0.64, 0.064, 0.165, 0.008); [kraut, kale, pepper, P.cream, olive].forEach((c, i) => { const x = -0.59 + i * 0.125, r = rng(i + 3); k.mat(P.stainless).box(x, y + 0.066, z, 0.112, 0.006, 0.142, 0.002); k.mat(c).box(x, y + 0.068, z, 0.098, 0.01, 0.128, 0); if (!k.near) return; for (let j = 0; j < 9; j++) k.ball([x + (r() - 0.5) * 0.074, y + 0.073, z + (r() - 0.5) * 0.1], [0.012 + r() * 0.006, 0.006, 0.011 + r() * 0.006], 5, 3); k.mat(P.chrome).tube([[x + 0.01, y + 0.07, z - 0.02], [x + 0.03, y + 0.105, z - 0.075], [x + 0.036, y + 0.12, z - 0.1]], 0.0035, 4); });
  k.mat(P.charcoal).box(0.13, y + 0.06, z + 0.02, 0.12, 0.12, 0.1, 0.012).mat(P.paper).box(0.13, y + 0.066, z - 0.036, 0.075, 0.05, 0.016, 0.004);
}

/** The deck, as the vendor sees it: grill on the right, board and bottle in the middle, buns and tin on the left, cans in front. */
function deck(k: Kit): void {
  const y = CART.deck, gx = 0.42, gz = 0.05, gw = 0.5, gd = 0.44, { buns: [ux, , uz], make: [mx, , mz], tin: [tx, , tz], reader: [rx, , rz] } = PUT;
  // the grill: a tray of embers under thin bars, a low screen against the wind
  k.mat(P.castIron).box(gx, y + 0.012, gz, gw, 0.024, gd, 0.004); k.mat(embers).box(gx, y + 0.026, gz, gw - 0.05, 0.006, gd - 0.05, 0, 'y'); k.mat(P.castIron); for (const s of [-1, 1]) k.box(gx + s * (gw / 2 - 0.012), y + 0.026, gz, 0.024, 0.05, gd, 0.003).box(gx, y + 0.026, gz + s * (gd / 2 - 0.012), gw, 0.05, 0.024, 0.003); if (k.near) for (let i = 0; i < 15; i++) k.g.box(gx - 0.21 + i * 0.03, y + 0.044, gz, 0.008, 0.007, gd - 0.03); else if (k.mid) for (let i = 0; i < 6; i++) k.g.box(gx - 0.2 + i * 0.08, y + 0.044, gz, 0.02, 0.007, gd - 0.03);
  k.mat(P.stainless).box(gx, y + 0.07, gz - gd / 2 - 0.02, gw + 0.02, 0.14, 0.008, 0.002).box(gx + gw / 2 + 0.014, y + 0.06, gz - 0.08, 0.008, 0.12, gd * 0.66, 0.002);
  if (!k.mid) { k.mat(P.stainless).box(-0.3, y + 0.05, -0.05, 0.75, 0.1, 0.4, 0, 'y'); return; }
  // where it is put together: a white board with a sheet of paper on it, more sheets beside it
  k.mat(P.white).box(mx, y + 0.008, mz + 0.01, 0.26, 0.016, 0.22, 0.004); k.mat(sheet).box(mx - 0.01, y + 0.0185, mz, 0.19, 0.003, 0.16, 0); if (k.near) { k.move(-0.12, y, -0.12, (q) => q.mat(sheet).box(0, 0.02, 0, 0.17, 0.04, 0.15, 0.003), 0.12); k.mat(P.stainless).box(0.115, y + 0.006, 0.17, 0.05, 0.012, 0.22, 0.002); }
  // buns in their bag, whose edge is rolled down
  const r = rng(5); sack(k, ux, y, uz); for (let i = 0; i < k.pick(7, 3, 0); i++) k.mat(crust).ball([ux - 0.08 + (i % 3) * 0.075 + (r() - 0.5) * 0.02, y + 0.075 + (i > 4 ? 0.035 : 0), uz + (i % 2 ? 0.06 : -0.055) + (r() - 0.5) * 0.02], [0.034, 0.028, 0.07], 8, 5);
  if (!k.near) return; k.mat(crumb); for (let i = 0; i < 3; i++) k.box(ux - 0.08 + i * 0.075, y + 0.102, uz + (i % 2 ? 0.06 : -0.055), 0.006, 0.006, 0.1, 0.002);
  // tin with the money, stand of the card reader, cans of pop in front
  k.mat(P.charcoal).box(tx, y + 0.045, tz, 0.2, 0.09, 0.15, 0.006); k.mat(P.green).box(tx + 0.03, y + 0.092, tz, 0.12, 0.004, 0.065, 0); k.mat(P.charcoal).box(rx, y + 0.006, rz, 0.09, 0.012, 0.14, 0.003);
  [P.red, P.green, P.orange, P.blue, P.greyLight].forEach((c, i) => { const x = -0.42 + i * 0.071, z = -0.27 + (i % 2) * 0.01; k.mat(c).turn(x, z, [[0.026, y], [0.032, y + 0.012], [0.032, y + 0.108], [0.026, y + 0.12]], 12); k.mat(P.chrome).turn(x, z, [[0.026, y + 0.12], [0.024, y + 0.117], [0, y + 0.117]], 12); });
}

// ---- things in hands ------------------------------------------------------------------------------------------------------
const two = (f: (k: Kit) => void): Geo[] => [0, 1].map((l) => { const k = new Kit(l as 0 | 1); f(k); return k.g; });
/** A sausage along X, a little bent, with the marks of the grill on two sides. */
const banger = (k: Kit, axis: 'x' | 'z', y = 0, l = 0.155): void => { const r = 0.0135, p = (t: number, d = 0): V3 => { const u = t * l * 0.5, v = y + 0.006 * (1 - t * t) + d; return axis === 'x' ? [u, v, 0] : [0, v, u]; }; k.mat(skin).tube(k.near ? [-0.9, -0.45, 0, 0.45, 0.9].map((t) => p(t)) : [p(-0.9), p(0.9)], r, k.near ? 10 : 6, true); for (const s of [-1, 1]) k.ball(p(s * 0.9), r * 1.02, k.pick(9, 5, 4), k.pick(6, 4, 3)); if (k.near) { k.mat(mark); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const q = p(-0.6 + i * 0.4, s * (r - 0.0006)); k.g.box(q[0], q[1], q[2], axis === 'x' ? 0.007 : 0.013, 0.0022, axis === 'x' ? 0.013 : 0.007); } } };
/** A bun along Z, cut open at the top: two halves and what one sees of the inside. */
const roll = (k: Kit, l = 0.15): void => { for (const s of [-1, 1]) k.mat(crust).at(m4.mul(m4.translate(s * 0.0165, 0, 0), m4.rotZ(s * -0.28)), (q) => q.ball([0, 0, 0], [0.0165, 0.0255, l / 2], q.pick(12, 7, 5), q.pick(8, 5, 4))); k.mat(crumb).box(0, -0.004, 0, 0.022, 0.026, l * 0.82, 0.004); };
/** Hangs in the hand: origin where thumb and fingers hold it, long side along Z. */
export const THINGS: Record<string, () => Geo[]> = {
  sausage: () => two((k) => banger(k, 'x')),
  bun: () => two((k) => roll(k)),
  dog: () => two((k) => { roll(k); banger(k, 'z', 0.014, 0.165); }),
  /** Half of it is eaten: what is left is in front, the bite towards the mouth (+Z). */ half: () => two((k) => { k.at(m4.translate(0, 0, -0.036), (q) => { roll(q, 0.078); banger(q, 'z', 0.014, 0.086); }); k.mat(crumb).ball([0, 0, 0.002], [0.024, 0.02, 0.008], 7, 5); }),
  /** A wavy line on top of a hot dog. */ line: () => two((k) => { k.mat(sauce).tube(Array.from({ length: k.pick(25, 9, 5) }, (_, i, a = k.pick(24, 8, 4)): V3 => [Math.sin(i * k.pick(1.35, 2.2, 3)) * 0.008, 0.0325 + 0.004 * (1 - ((i / a) * 2 - 1) ** 2), -0.066 + (i / a) * 0.132]), 0.0032, k.pick(6, 4, 3)); }),
  /** The sheet around its lower half. */ paper: () => two((k) => { const n = k.pick(9, 5, 4), at = (i: number, e: number): V3 => { const a = Math.PI * (1.08 + 0.84 * (i / n)), r = 0.036 + (e ? 0.004 : 0); return [Math.cos(a) * r * 1.05, Math.sin(a) * r + 0.002 + (i === 0 || i === n ? 0.007 : 0), 0]; }, g = k.mat(sheet).g; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = at(i, 0), b = at(i + 1, 0), z0 = -0.05 - 0.01 * (i % 2), z1 = 0.088 + 0.008 * ((i + 1) % 2), nx = (a[0] + b[0]) * 0.5, ny = (a[1] + b[1]) * 0.5 - 0.002, l = Math.hypot(nx, ny) || 1, N: V3 = [(s * nx) / l, (s * ny) / l, 0], e = s > 0 ? 1.02 : 1, q: V3[] = [[a[0] * e, a[1] * e, z0], [b[0] * e, b[1] * e, z0], [b[0] * e, b[1] * e, z1], [a[0] * e, a[1] * e, z1]], v = q.map((p, j) => g.v(p, N, j % 2, j >> 1)); if (s < 0) { g.tri(v[0]!, v[2]!, v[1]!); g.tri(v[0]!, v[3]!, v[2]!); } else { g.tri(v[0]!, v[1]!, v[2]!); g.tri(v[0]!, v[2]!, v[3]!); } } }),
  /** From the hand forward; `wide` is how far the two arms are apart at the tip. */ tongs: () => two((k) => tongs(k, 0.034)), tongsShut: () => two((k) => tongs(k, 0.015)),
  /** Upright, held about its middle. */ bottle: () => two((k) => { bottle(k, 0, -0.07, 0, squeeze); }),
  reader: () => two((k) => { k.mat(P.charcoal).box(0, 0, 0, 0.072, 0.024, 0.15, 0.008); k.mat(P.screen).box(0, 0.0125, -0.036, 0.056, 0.002, 0.05, 0); if (k.near) { k.mat(P.grey); for (let i = 0; i < 9; i++) k.box(-0.018 + (i % 3) * 0.018, 0.0135, 0.008 + Math.floor(i / 3) * 0.016, 0.013, 0.004, 0.011, 0.001); k.mat(P.boxGreen).box(0.018, 0.0135, 0.058, 0.013, 0.004, 0.011, 0.001); } }),
  card: () => two((k) => k.mat(tint).box(0, 0, -0.03, 0.054, 0.0012, 0.086, 0)), note: () => two((k) => k.mat(tint).box(0, 0, -0.05, 0.07, 0.001, 0.152, 0)),
  rag: () => two((k) => { k.mat(rag).ball([0, 0, 0], [0.062, 0.012, 0.05], k.pick(11, 7, 5), k.pick(6, 4, 3)); if (k.near) k.box(0.05, -0.002, 0.03, 0.05, 0.007, 0.055, 0.003).box(-0.045, -0.003, -0.03, 0.055, 0.006, 0.05, 0.003); }),
  crumple: () => two((k) => { k.mat(sheet).ball([0, 0, 0], [0.026, 0.021, 0.024], 6, 5); if (k.near) k.ball([0.012, 0.008, 0.006], [0.016, 0.014, 0.018], 5, 4); }),
};
/** An open plastic bag, its rim turned over and crumpled. */
function sack(k: Kit, x: number, y: number, z: number): void {
  const n = k.pick(30, 14, 8), r = rng(11), g = k.mat(film).g, rows: [number, number, number][] = k.near ? [[0.8, 0.002, 0], [0.98, 0.012, 0.006], [1.02, 0.045, 0.02], [0.96, 0.08, 0.026], [1.0, 0.112, 0.034], [1.1, 0.108, 0.036], [1.14, 0.082, 0.03], [1.12, 0.076, 0.03], [1.0, 0.104, 0.03], [0.93, 0.07, 0.01], [0.88, 0.03, 0]] : [[0.9, 0.002, 0], [1, 0.05, 0.02], [1.08, 0.105, 0.03], [0.92, 0.05, 0]];
  const P: V3[][] = rows.map(([s, h, e], j) => { const l = Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * TAU, c = Math.cos(a), d = Math.sin(a), q = (Math.abs(c) ** 3.2 + Math.abs(d) ** 3.2) ** (-1 / 3.2), w = 0.5 * Math.sin(i * 2.1 + j * 0.7) + (r() - 0.5); return [x + c * q * (0.165 * s + w * e * 0.55), y + h + w * e * 0.75 * (j ? 1 : 0), z + d * q * (0.118 * s + w * e * 0.55)]; }); return l; });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = P[j]![i]!, b = P[j]![(i + 1) % n]!, c = P[j + 1]![(i + 1) % n]!, d = P[j + 1]![i]!; for (const [p, q, t] of [[a, c, b], [a, d, c]] as const) { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], N: V3 = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = Math.hypot(...N) || 1, m: V3 = [N[0] / l, N[1] / l, N[2] / l]; g.tri(g.v(p, m, 0, 0), g.v(q, m, 1, 0), g.v(t, m, 1, 1)); } }
}
function tongs(k: Kit, wide: number): void { k.mat(P.chrome); for (const s of [-1, 1]) { k.tube([[s * 0.004, 0, 0.055], [s * wide * 0.42, 0, -0.02], [s * wide * 0.72, 0, -0.12], [s * wide, -0.004, -0.2]], 0.0042, k.pick(6, 4, 3)); if (k.near) k.box(s * wide, -0.005, -0.212, 0.004, 0.02, 0.034, 0.0015).mat(P.red).box(s * wide * 0.5, 0, -0.035, 0.009, 0.013, 0.09, 0.003).mat(P.chrome); } if (k.near) k.ball([0, 0, 0.056], 0.007, 7, 5); }

// ---- on the head, origin and size as for a bicycle helmet (helmet.ts): in the middle of the head, −Z is the front ---------------------------------
const felt = stuff('cap', [1, 1, 1], 0.88, { tint: true });
const norm = (n: V3): V3 => { const l = Math.hypot(...n); return [n[0] / l, n[1] / l, n[2] / l]; };
/** Dome of a cap or a cloth from the crown down to `rim` (height by direction, −1 = front). */
const dome = (k: Kit, grow: number, rim: (z: number) => number, m = 5): void => { const n = k.pick(20, 12, 8), rows = k.pick(m, 3, 2), g = k.mat(felt).g, [A, H, L] = HEAD, P0: number[] = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, x = Math.sin(a), z = -Math.cos(a), y0 = rim(z), u = (j / rows) * Math.PI * 0.5, up = Math.cos(u), out = Math.sin(u) ** 0.86; P0.push(g.v([x * A * grow * out, y0 + (H * grow - y0) * up, z * L * grow * out], norm([x * out * 1.1, up + 0.08, z * out * 0.9]), i / n, j / rows)); } for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = P0[j * (n + 1) + i]!, b = P0[j * (n + 1) + i + 1]!, c = P0[(j + 1) * (n + 1) + i]!, d = P0[(j + 1) * (n + 1) + i + 1]!; g.tri(a, b, d); g.tri(a, d, c); } };
export const HATS: (() => Geo[])[] = [
  // a plain cap with a bent peak
  () => two((k) => { dome(k, 1, capRim); const g = k.mat(felt).g, n = k.pick(10, 6, 4); for (const s of [1, -1]) { const v: number[] = []; for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1, a = t * 1.05, y = capRim(-Math.cos(a)) + 0.003, e = s > 0 ? 0 : -0.003; v.push(g.v([Math.sin(a) * HEAD[0], y + e, -Math.cos(a) * HEAD[2]], [0, s, -0.2 * s], i / n, 0), g.v([Math.sin(a * 0.86) * HEAD[0] * 1.02, 0.004 - 0.024 * t * t + e, -Math.cos(a) * HEAD[2] - 0.078 * Math.cos(t * 1.35)], [0, s, -0.2 * s], i / n, 1)); } for (let i = 0; i < n; i++) { const a = v[i * 2]!, b = v[i * 2 + 1]!, c = v[i * 2 + 2]!, d = v[i * 2 + 3]!; if (s > 0) { g.tri(a, d, b); g.tri(a, c, d); } else { g.tri(a, b, d); g.tri(a, d, c); } } } if (k.near) k.ball([0, HEAD[1], 0], [0.008, 0.005, 0.008], 6, 4); }),
  // a cloth, knotted at the back
  () => two((k) => { dome(k, 0.985, (z) => 0.004 - 0.03 * Math.max(0, z)); if (k.mid) { k.mat(felt).ball([0, -0.028, HEAD[2] + 0.004], [0.018, 0.014, 0.012], 7, 5); for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * 0.016, -0.06, HEAD[2] + 0.004), m4.rotZ(s * 0.35)), (q) => q.box(0, 0, 0, 0.026, 0.062, 0.004, 0.0015)); } }),
  // a knitted hat for cold days, turned up below
  () => two((k) => { dome(k, 1.06, () => -0.012, 6); const n = k.pick(20, 12, 8), g = k.mat(felt).g, [A, , L] = HEAD, ring: V2[] = [[1.06, -0.02], [1.13, -0.016], [1.14, 0.022], [1.07, 0.028]], v: number[] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; ring.forEach(([r, y], j) => v.push(g.v([Math.sin(a) * A * r, y, -Math.cos(a) * L * r], [Math.sin(a), j === 0 ? -0.6 : j === 3 ? 0.6 : 0, -Math.cos(a)], i / n, j / 3))); } for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = v[i * 4 + j]!, b = v[i * 4 + j + 1]!, c = v[i * 4 + 4 + j]!, d = v[i * 4 + 5 + j]!; g.tri(a, d, c); g.tri(a, b, d); } }),
];
/** For looking at them: `bun tools/preview.ts src/models/props/hotdog-cart.ts previewCart`. */
export const previewCart = (l: 0 | 1 | 2 = 0) => { const k = new Kit(l); hotdog_cart.build(k); return k.g; };
