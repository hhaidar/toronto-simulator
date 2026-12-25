/** What people in and in front of the food trucks hold (app/galley.ts): trays of food, rolls in foil, ice cream, and the tools of the cooks. Origin where the hand is, or the middle below for trays. */
import { rng, type Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Kit } from './kit.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2, stuff = (n: string, color: [number, number, number], rough: number, o: object = {}): number => defineMaterial(`meal.${n}`, { color, rough, noSnow: true, ...o });
const kraft = stuff('kraft', [0.52, 0.36, 0.2], 0.85), fries = stuff('fries', [0.9, 0.6, 0.18], 0.6), gravy = stuff('gravy', [0.24, 0.1, 0.035], 0.3), curd = stuff('curd', [0.93, 0.9, 0.8], 0.55), rice = stuff('rice', [0.86, 0.66, 0.24], 0.8), meat = stuff('meat', [0.33, 0.14, 0.06], 0.55), green = stuff('green', [0.16, 0.36, 0.07], 0.6);
const dough = stuff('dough', [0.88, 0.8, 0.66], 0.5), flat = stuff('flatbread', [0.8, 0.6, 0.34], 0.8), foil = stuff('foil', [0.75, 0.76, 0.78], 0.28, { metal: 0.9 }), waffle = stuff('waffle', [0.66, 0.4, 0.16], 0.75), cream = stuff('cream', [0.96, 0.92, 0.82], 0.5), wood = stuff('fork', [0.72, 0.55, 0.34], 0.8);
const two = (f: (k: Kit) => void): Geo[] => ([0, 1] as const).map((l) => { const k = new Kit(l); f(k); return k.g; });

/** A paper boat, 17 by 11 centimetres. */
function boat(k: Kit): void {
  const a = 0.085, b = 0.055, h = 0.034, s = 0.76, g = k.mat(kraft).g, ring = (u: number, y: number): V3[] => [[-a * u, y, -b * u], [a * u, y, -b * u], [a * u, y, b * u], [-a * u, y, b * u]], o = ring(1, h), i = ring(s, 0); g.quad(i[0]!, i[1]!, i[2]!, i[3]!).quad(i[3]!, i[2]!, i[1]!, i[0]!);
  const up = (l: V3[], e: number): V3[] => l.map(([x, y, z]) => [x, y + e, z]), I = up(i, 0.002); for (let q = 0; q < 4; q++) { const n = (q + 1) % 4; g.quad(i[q]!, o[q]!, o[n]!, i[n]!).quad(I[n]!, o[n]!, o[q]!, I[q]!); }
}
/** Food in it, as heaps of small pieces. */
function heap(k: Kit, m: number, n: number, seed: number, size: V3, at: [number, number, number, number], y = 0.02): void { const r = rng(seed); k.mat(m); for (let i = 0; i < k.pick(n, Math.ceil(n / 4), 1); i++) { const u = (r() - 0.5) * 2, v = (r() - 0.5) * 2; k.ball([at[0] + u * at[2], y + r() * 0.018 * (1.4 - Math.abs(u) - Math.abs(v) * 0.4), at[1] + v * at[3]], [size[0] * (0.8 + 0.5 * r()), size[1], size[2] * (0.8 + 0.5 * r())], k.near ? 5 : 4, 3); } }
function sticks(k: Kit, n: number): void { const r = rng(3); k.mat(fries); for (let i = 0; i < k.pick(n, 7, 3); i++) { const a = r() * TAU, l = 0.026 + r() * 0.02, x = (r() - 0.5) * 0.09, z = (r() - 0.5) * 0.05, y = 0.022 + r() * 0.022, e = (r() - 0.5) * 0.016; k.tube([[x - Math.cos(a) * l, y - e, z - Math.sin(a) * l * 0.7], [x + Math.cos(a) * l, y + e, z + Math.sin(a) * l * 0.7]], 0.0046, 4); } }

export const TRUCK_THINGS: Record<string, () => Geo[]> = {
  trayEmpty: () => two((k) => boat(k)),
  /** Fries with cheese curds and gravy. */ trayFries: () => two((k) => { boat(k); sticks(k, 34); heap(k, gravy, 7, 5, [0.02, 0.006, 0.016], [0, 0, 0.035, 0.018], 0.037); heap(k, curd, 11, 9, [0.0085, 0.007, 0.008], [0, 0, 0.05, 0.028], 0.04); }),
  /** Yellow rice, meat, something green and a white sauce. */ trayRice: () => two((k) => { boat(k); k.mat(rice).ball([-0.03, 0.016, 0], [0.043, 0.024, 0.043], k.pick(10, 6, 5), k.pick(6, 4, 3)); heap(k, meat, 14, 21, [0.013, 0.008, 0.01], [0.032, 0.004, 0.028, 0.026], 0.024); heap(k, green, 8, 23, [0.011, 0.005, 0.009], [0.022, -0.032, 0.036, 0.008], 0.026); if (k.near) k.mat(curd).tube([[-0.055, 0.037, 0.016], [-0.03, 0.043, -0.012], [-0.005, 0.04, 0.018], [0.02, 0.04, -0.008], [0.045, 0.038, 0.014]], 0.0032, 5); }),
  trayDumplings: () => two((k) => { boat(k); for (let i = 0; i < 6; i++) { const x = -0.045 + (i % 3) * 0.045, z = i < 3 ? -0.02 : 0.022; k.mat(dough).ball([x, 0.02, z], [0.021, 0.016, 0.017], k.pick(9, 6, 5), k.pick(6, 4, 3)); if (k.near) k.tube([[x - 0.017, 0.031, z], [x, 0.039, z + 0.002], [x + 0.017, 0.031, z]], 0.0035, 5); } if (k.near) k.mat(gravy).ball([0.066, 0.02, 0], [0.009, 0.004, 0.02], 6, 4); }),
  trayTacos: () => two((k) => { boat(k); for (const x of [-0.042, 0, 0.042]) { k.mat(flat); for (const s of [-1, 1]) k.ball([x + s * 0.0085, 0.032, 0], [0.004, 0.027, 0.045], k.pick(8, 5, 4), k.pick(5, 3, 3)); heap(k, meat, 6, 31, [0.008, 0.006, 0.009], [x, 0, 0.003, 0.03], 0.046); if (k.near) heap(k, green, 5, 33, [0.005, 0.003, 0.005], [x, 0, 0.004, 0.028], 0.053); } }),
  /** Rolled bread, foil round its lower half; upright, held in the middle. */ wrap: () => two((k) => { const n = k.pick(12, 7, 5); k.mat(foil).cyl([0, -0.085, 0], [0, 0.012, 0], 0.022, 0.029, n, 'bottom').mat(flat).cyl([0, 0.0, 0], [0, 0.085, 0], 0.0265, 0.028, n, false); k.mat(meat).ball([0, 0.083, 0], [0.024, 0.007, 0.024], n, 4); if (k.near) { heap(k, green, 7, 41, [0.008, 0.004, 0.007], [0, 0, 0.014, 0.014], 0.086); heap(k, curd, 3, 43, [0.007, 0.003, 0.006], [0, 0, 0.01, 0.012], 0.089); } }),
  wrapHalf: () => two((k) => { const n = k.pick(12, 7, 5); k.mat(foil).cyl([0, -0.085, 0], [0, 0.006, 0], 0.022, 0.029, n, 'bottom').mat(flat).cyl([0, 0, 0], [0, 0.026, 0], 0.0265, 0.028, n, false); k.mat(meat).ball([0, 0.024, 0], [0.024, 0.008, 0.024], n, 4); }),
  /** Soft ice, turned three times round. */ cone: () => two((k) => { const n = k.pick(14, 8, 5); k.mat(waffle).cyl([0, -0.075, 0], [0, 0.035, 0], 0.007, 0.028, n, 'bottom'); k.mat(cream).turn(0, 0, [[0.028, 0.033], [0.038, 0.045], [0.033, 0.058], [0.031, 0.06], [0.034, 0.069], [0.026, 0.083], [0.023, 0.085], [0.024, 0.092], [0.014, 0.106], [0, 0.122]], n); }),
  coneHalf: () => two((k) => { const n = k.pick(14, 8, 5); k.mat(waffle).cyl([0, -0.075, 0], [0, 0.035, 0], 0.007, 0.028, n, 'bottom'); k.mat(cream).turn(0, 0, [[0.027, 0.034], [0.03, 0.042], [0.022, 0.052], [0, 0.056]], n); }),
  coneShell: () => two((k) => k.mat(waffle).cyl([0, -0.075, 0], [0, 0.035, 0], 0.007, 0.028, k.pick(14, 8, 5), 'bottom')),
  /** Tools point forward from the hand (−Z). */ fork: () => two((k) => { k.mat(wood).box(0, 0, -0.05, 0.008, 0.0022, 0.1, 0); k.box(0, 0, -0.108, 0.017, 0.0022, 0.02, 0); if (k.near) for (const s of [-1, 0, 1]) k.box(s * 0.0065, 0, -0.127, 0.0038, 0.002, 0.02, 0); }),
  turner: () => two((k) => { k.mat(P.black).box(0, 0, 0.0, 0.022, 0.016, 0.12, 0.004).mat(P.stainless).box(0, -0.006, -0.12, 0.014, 0.004, 0.14, 0.001).box(0, -0.018, -0.225, 0.08, 0.002, 0.095, 0); }),
  knife: () => two((k) => { k.mat(P.black).box(0, 0, 0, 0.02, 0.026, 0.115, 0.004).mat(P.stainless).box(0, 0.002, -0.2, 0.0024, 0.032, 0.29, 0); }),
  /** A frying basket: the hand is at the end of its handle, the wire box 14 to 42 centimetres in front of it and lower. */ basket: () => two((k) => {
    k.mat(P.castIron).tube([[0, 0, 0.05], [0, 0, -0.03], [0, -0.075, -0.15]], 0.009, k.pick(6, 4, 3)); const x = 0.075, y0 = -0.19, y1 = -0.075, z0 = -0.15, z1 = -0.42; for (const y of [y1, y0]) for (const [a, b] of [[[-x, y, z0], [x, y, z0]], [[x, y, z0], [x, y, z1]], [[x, y, z1], [-x, y, z1]], [[-x, y, z1], [-x, y, z0]]] as [V3, V3][]) k.tube([a, b], 0.004, k.pick(5, 3, 3));
    if (k.near) for (let i = 0; i <= 6; i++) { const z = z0 + ((z1 - z0) * i) / 6; for (const s of [-1, 1]) k.tube([[s * x, y1, z], [s * x, y0, z]], 0.0018, 3); k.tube([[-x, y0, z], [x, y0, z]], 0.0018, 3); } k.mat(fries); const r = rng(8); for (let i = 0; i < k.pick(44, 10, 4); i++) { const a = r() * TAU, l = 0.03 + r() * 0.012, u = (r() - 0.5) * 0.09, v = z0 - 0.05 - r() * 0.17, y = y0 + 0.012 + r() * 0.05; k.tube([[u - Math.cos(a) * l * 0.7, y, v - Math.sin(a) * l], [u + Math.cos(a) * l * 0.7, y + 0.008, v + Math.sin(a) * l]], 0.005, 4); }
  }),
};
/** Which tray belongs to which truck. */
export const TRAY_OF: Partial<Record<string, string>> = { truck_poutine: 'trayFries', truck_platters: 'trayRice', truck_jerk: 'trayRice', truck_dumplings: 'trayDumplings', truck_tacos: 'trayTacos' };
/** Of these there may be many at once. */
export const BROAD: ReadonlySet<string> = new Set(['trayFries', 'trayRice', 'trayDumplings', 'trayTacos', 'wrap', 'wrapHalf', 'cone', 'coneHalf']);
