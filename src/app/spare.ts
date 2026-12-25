/** What people have with them for their time off (sim/spare.ts): book, laptop, map and guitar in the hands, blankets and food on the grass. */
import { Geo, m4, type V2, type V3 } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import { Kit, type Lod } from '../models/props/kit.ts';
import { P } from '../models/props/mats.ts';
import { ACT, type PedState } from '../sim/types.ts';
import { RUG, SPARE } from '../sim/spare.ts';
import { BOOK, SHEET_MAP, type SheetSize } from '../shared/held.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';

const cloth = (name: string, k: number, tint = true): number => defineMaterial(`rug.${name}`, { color: [k, k, k], rough: 0.95, tint, noSnow: true });
const white = cloth('white', 0.7, false), mid = cloth('mid', 0.86), dark = cloth('dark', 0.5), wicker = defineMaterial('rug.wicker', { color: [0.56, 0.38, 0.2], rough: 0.9, noSnow: true }), cane = defineMaterial('rug.cane', { color: [0.4, 0.25, 0.12], rough: 0.85, noSnow: true });
const crust = defineMaterial('food.crust', { color: [0.68, 0.42, 0.17], rough: 0.8, noSnow: true }), berry = defineMaterial('food.berry', { color: [0.7, 0.05, 0.05], rough: 0.4, noSnow: true }), leaf = defineMaterial('food.leaf', { color: [0.24, 0.42, 0.1], rough: 0.7, noSnow: true }), cheese = defineMaterial('food.cheese', { color: [0.93, 0.72, 0.28], rough: 0.6, noSnow: true }), water = defineMaterial('food.water', { color: [0.55, 0.72, 0.78], rough: 0.12, noSnow: true }), juice = defineMaterial('food.juice', { color: [0.92, 0.45, 0.06], rough: 0.2, noSnow: true });
const cover = defineMaterial('book.cover', { color: [1, 1, 1], rough: 0.55, tint: true, noSnow: true }), page = defineMaterial('book.page', { color: [0.9, 0.87, 0.79], rough: 0.92, noSnow: true }), type = defineMaterial('book.type', { color: [0.42, 0.41, 0.39], rough: 0.95, noSnow: true });
const alu = defineMaterial('laptop.shell', { color: [0.62, 0.63, 0.65], rough: 0.36, metal: 0.8, noSnow: true }), spruce = defineMaterial('guitar.top', { color: [0.8, 0.52, 0.24], rough: 0.25, coat: 0.6, noSnow: true }), rosewood = defineMaterial('guitar.side', { color: [0.27, 0.12, 0.06], rough: 0.3, coat: 0.6, noSnow: true });
const levels = (n: number, f: (k: Kit) => void): Geo[] => Array.from({ length: n }, (_, l) => { const k = new Kit((n === 2 && l === 1 ? 2 : l) as Lod); f(k); return k.g; });

/** Open, flat on its back: the reader looks along -Z, the pages show up. Origin between the hands, which hold it by the outer edges. */
const book = (): Geo[] => levels(2, (k) => {
  const W = 0.128, H = 0.196, n = k.near ? 6 : 1, high = (u: number): number => 0.004 + 0.013 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.06)) * (1 - 0.35 * u);
  for (const s of [-1, 1]) { k.mat(cover).box(s * (W / 2 + 0.003), 0, 0, W + 0.006, 0.0026, H + 0.008, 0); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, xa = s * a * W, xb = s * b * W, ya = high(a), yb = high(b), l: V3[] = [[xa, ya, H / 2], [xb, yb, H / 2], [xb, yb, -H / 2], [xa, ya, -H / 2]]; if (s < 0) l.reverse(); k.mat(page).g.quad(l[0]!, l[1]!, l[2]!, l[3]!); } }
  if (k.near) { k.mat(page); for (const s of [-1, 1]) { k.box(s * W, 0.004, 0, 0.002, 0.007, H, 0); for (const e of [-1, 1]) k.box(s * W * 0.5, 0.0055, e * (H / 2 - 0.001), W, 0.009, 0.002, 0); } k.mat(type); for (const s of [-1, 1]) for (let r = 0; r < 19; r++) { const z = -H / 2 + 0.02 + r * 0.0083, end = r % 6 === 5 ? 0.55 : 0.9; for (let i = 0; i < 4; i++) { const a = 0.13 + ((i + 0) / 4) * (end - 0.13), b = 0.13 + ((i + 1) / 4) * (end - 0.13), l: V3[] = [[s * a * W, high(a) + 0.0007, z + 0.0016], [s * b * W, high(b) + 0.0007, z + 0.0016], [s * b * W, high(b) + 0.0007, z - 0.0016], [s * a * W, high(a) + 0.0007, z - 0.0016]]; if (s < 0) l.reverse(); k.g.quad(l[0]!, l[1]!, l[2]!, l[3]!); } } }
});
/** On the knees of somebody who looks along -Z; the origin lies in the middle of the keys. */
const laptop = (): Geo[] => levels(2, (k) => {
  k.mat(alu).box(0, -0.007, 0, 0.31, 0.012, 0.215, 0.004); k.mat(P.plastic); if (k.near) { for (let r = 0; r < 5; r++) for (let i = 0; i < 13; i++) k.box(-0.132 + i * 0.022, 0.0003, -0.078 + r * 0.0205, 0.0185, 0.0022, 0.0168, 0); k.mat(P.greyLight).box(0, -0.0006, 0.066, 0.105, 0.001, 0.062, 0); } else k.box(0, 0.0003, -0.037, 0.285, 0.0022, 0.1, 0);
  k.at(m4.mul(m4.translate(0, -0.002, -0.107), m4.rotX(-0.32)), (q) => { q.mat(alu).box(0, 0.105, 0, 0.31, 0.21, 0.006, 0.0025); q.mat(P.black).box(0, 0.106, 0.0034, 0.3, 0.198, 0.0008, 0); q.mat(P.screen).box(0, 0.108, 0.0042, 0.284, 0.178, 0.0006, 0); if (q.near) { q.mat(P.paper); for (let r = 0; r < 9; r++) q.box(-0.02 - (r % 3) * 0.012, 0.18 - r * 0.0165, 0.0047, 0.17 - (r % 3) * 0.024, 0.005, 0.0004, 0); } });
});
/** A map of the city, unfolded: blocks, the lake, a park. No place in particular. */
const map = (): Geo[] => levels(2, (k) => {
  const W = 0.42, H = 0.29, n = 4, y = (x: number): number => 0.007 * (Math.round(x * n) % 2 ? 1 : -1); for (let i = 0; i < n; i++) { const a = i / n - 0.5, b = (i + 1) / n - 0.5, q = (x: number, z: number, up: number): V3 => { const t = (x + 0.5) * n - i; return [x * W, y(a + 0.5) * (1 - t) + y(b + 0.5) * t + up, z * H]; }, at = (x0: number, z0: number, x1: number, z1: number, up: number): void => void k.g.quad(q(x0, z1, up), q(x1, z1, up), q(x1, z0, up), q(x0, z0, up));
    k.mat(page); at(a, -0.5, b, 0.5, 0); k.g.quad(q(a, -0.5, -0.0008), q(b, -0.5, -0.0008), q(b, 0.5, -0.0008), q(a, 0.5, -0.0008)); k.mat(water); at(a, 0.33, b, 0.5, 0.0008);
    const back = (x0: number, z0: number, x1: number, z1: number): void => void k.g.quad(q(x0, z0, -0.0016), q(x1, z0, -0.0016), q(x1, z1, -0.0016), q(x0, z1, -0.0016)); if (i === 1) { k.mat(P.blue); back(a, -0.5, b, 0.5); k.mat(P.white); back(a + 0.04, -0.36, b - 0.04, -0.26); back(a + 0.04, -0.2, b - 0.1, -0.16); k.mat(leaf); back(a + 0.03, 0.02, b - 0.03, 0.36); } else { k.mat(i % 2 ? cheese : P.greyLight); back(a + 0.02, -0.44, b - 0.02, -0.18); k.mat(type); for (let r = 0; r < 7; r++) back(a + 0.03, -0.1 + r * 0.07, b - 0.03 - (r % 3) * 0.03, -0.1 + r * 0.07 + 0.022); } if (!k.near) continue;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) { const x0 = a + (c + 0.08) / 3 / n, x1 = a + (c + 0.86) / 3 / n, z0 = -0.47 + r * 0.112, green = (i * 3 + c + r * 5) % 11 === 0; k.mat(green ? leaf : (i + c + r) % 4 ? P.cream : cheese); at(x0, z0, x1, z0 + 0.092, 0.0008); } }
});
/** Steel strings, the face towards -Z, the neck up to the left of the player (-X). Origin on the strings over the sound hole. */
const guitar = (): Geo[] => levels(2, (k) => k.at(m4.rotZ(-0.33), (g) => {
  const R = Math.PI, half: V2[] = []; const n = g.pick(26, 16, 9); for (let i = 0; i <= n; i++) { const t = i / n, u = -0.39 + 0.53 * t, w = Math.sqrt(Math.max(0, 1 - ((u + 0.2) / 0.19) ** 2)) * 0.195, v = Math.sqrt(Math.max(0, 1 - ((u - 0.025) / 0.115) ** 2)) * 0.142, r = Math.max(w, v, u > -0.1 && u < 0.03 ? 0.118 : 0); half.push([-u, r]); } void R;
  const ring: V2[] = [...half, ...half.slice(0).reverse().map(([x, y]): V2 => [x, -y])].filter(([x, y], i, l) => { const q = l[(i + 1) % l.length]!; return Math.hypot(x - q[0], y - q[1]) > 0.002; });
  g.mat(rosewood).prism('z', ring, 0.006, 0.104, {}); g.mat(spruce).prism('z', ring.map(([x, y]): V2 => [x * 0.992, y * 0.985]), 0.004, 0.0075, {}); g.mat(P.black).front(0, 0, 0.0035, (f) => f.dot(0, 0, 0.05)); if (g.near) g.mat(P.cream).front(0, 0, 0.0033, (f) => f.ring(0, 0, 0.05, 0.057));
  g.mat(rosewood).box(0.165, 0, 0.0025, 0.026, 0.155, 0.01, 0.002).box(-0.305, 0, 0.002, 0.41, 0.05, 0.007, 0.001); g.mat(cane).box(-0.33, 0, 0.016, 0.38, 0.044, 0.022, 0.006); g.mat(rosewood).box(-0.585, 0, 0.016, 0.17, 0.068, 0.014, 0.003); if (!g.near) return;
  g.mat(P.steel); for (let i = 0; i < 6; i++) { const y = (i - 2.5) * 0.0092; g.box(-0.168, y, -0.0035, 0.665, 0.0011, 0.0011, 0); } for (let i = 1; i < 13; i++) g.box(-0.49 + 0.65 * (1 - 2 ** (-i / 12)), 0, -0.0015, 0.0016, 0.049, 0.002, 0); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.box(-0.535 - i * 0.045, s * 0.045, 0.016, 0.012, 0.03, 0.008, 0.002);
}));

/** Cloth that lies on the grass: checks of three tones or stripes, not quite flat, the hem down in the blades. */
const spread = (w: number, l: number, nx: number, nz: number, tone: (i: number, j: number) => number): Geo[] => levels(2, (k) => {
  const a = k.near ? nx : 1, b = k.near ? nz : 1, y = (u: number, v: number): number => (!k.near ? 0.02 : Math.min(u, v, 1 - u, 1 - v) < 0.001 ? 0.006 : 0.026 + 0.008 * Math.sin(u * 17 + v * 5) * Math.sin(v * 13 - u * 4) + 0.004 * Math.sin(u * 41) * Math.sin(v * 37));
  k.g.surface(a, b, (u, v) => [(u - 0.5) * w, y(u, v), (0.5 - v) * l], { mat: (u, v) => (k.near ? tone(Math.min(nx - 1, Math.floor(u * nx)), Math.min(nz - 1, Math.floor(v * nz))) : mid) });
});
const rug = (): Geo[] => spread(2.3, 2.3, 28, 28, (i, j) => (i % 2 && j % 2 ? dark : i % 2 || j % 2 ? mid : white)), towel = (): Geo[] => spread(0.86, 1.9, 4, 24, (_i, j) => (j % 8 === 1 || j % 8 === 3 ? white : j % 8 === 2 ? dark : mid));
const basket = (): Geo[] => levels(2, (k) => {
  const n = k.pick(7, 4, 2), ring = (w: number, d: number): V2[] => [[-w, -d], [w, -d], [w, d], [-w, d]]; k.mat(wicker); for (let i = 0; i < n; i++) { const t = i / n, g = i % 2 ? 0.004 : 0; k.prism('y', ring(0.158 + 0.03 * t + g, 0.1 + 0.022 * t + g), 0.03 + 0.17 * t, 0.03 + 0.17 * (i + 1) / n, {}); }
  k.mat(cane).box(0, 0.205, 0, 0.39, 0.014, 0.26, 0.004); k.mat(white).box(-0.09, 0.216, 0, 0.17, 0.012, 0.24, 0.005); if (k.near) k.mat(P.clothRed).box(-0.09, 0.2225, 0, 0.13, 0.002, 0.2, 0); k.mat(cane); const m = k.pick(12, 8, 5); k.tube(Array.from({ length: m + 1 }, (_, i): V3 => { const a = (i / m) * Math.PI; return [0.02, 0.2 + 0.16 * Math.sin(a), -0.128 * Math.cos(a)]; }), 0.009, 6);
});
const bottle = (k: Kit, x: number, z: number, fill: number): void => { k.mat(fill).turn(x, z, [[0.034, 0.03], [0.036, 0.034], [0.036, 0.17], [0.014, 0.215], [0.014, 0.235]], 12); k.mat(P.white).cyl([x, 0.233, z], [x, 0.25, z], 0.0165, 0.0165, 10); }, cup = (k: Kit, x: number, z: number): void => { k.mat(P.paper).cyl([x, 0.03, z], [x, 0.115, z], 0.028, 0.036, 12, 'bottom'); k.mat(juice).cyl([x, 0.09, z], [x, 0.094, z], 0.033, 0.033, 10, 'top'); };
/** What is in the middle; nothing further out than 0.3 m, that is where the legs are. */
const food = (kind: 0 | 1): Geo[] => levels(2, (k) => {
  const plate = (x: number, z: number, r: number): void => void k.mat(P.white).cyl([x, 0.03, z], [x, 0.038, z], r * 0.75, r, 18);
  if (kind === 0) { // bread and cheese on a board, strawberries, water
    k.mat(P.ply).box(0.02, 0.038, -0.03, 0.3, 0.016, 0.17, 0.004); k.mat(crust).ball([-0.02, 0.066, -0.055], [0.12, 0.026, 0.031], 12, 7); k.mat(cheese).prism('y', [[0.08, 0.03], [0.15, 0.03], [0.15, -0.03]], 0.046, 0.084, {}); plate(-0.13, 0.14, 0.095); k.mat(berry); for (let i = 0; i < k.pick(9, 5, 3); i++) { const a = i * 2.4, r = 0.017 * Math.sqrt(i) * 1.25; k.ball([-0.13 + Math.cos(a) * r, 0.053 + (i < 3 ? 0.014 : 0), 0.14 + Math.sin(a) * r], 0.0155, 7, 5); } bottle(k, 0.2, 0.12, water); cup(k, 0.09, 0.16); cup(k, -0.2, -0.05);
  } else { // melon, sandwiches in a box, juice
    plate(0.06, -0.09, 0.13); for (let i = 0; i < 3; i++) k.move(0.02 + i * 0.045, 0.04, -0.09, (q) => { const arc = (r: number): V2[] => Array.from({ length: 7 }, (_, j): V2 => { const a = Math.PI + (j / 6) * Math.PI; return [Math.cos(a) * r, 0.085 + Math.sin(a) * r]; }); q.mat(leaf).prism('x', arc(0.085), -0.009, 0.009, {}); q.mat(berry).prism('x', arc(0.075), -0.0095, 0.0095, {}); }, 0.25);
    k.mat(P.greyLight).box(-0.15, 0.055, 0.07, 0.19, 0.05, 0.13, 0.008); k.mat(crust); for (let i = 0; i < 3; i++) k.box(-0.205 + i * 0.055, 0.082, 0.07, 0.034, 0.03, 0.1, 0.005); bottle(k, 0.17, 0.12, juice); bottle(k, 0.1, 0.17, water); cup(k, -0.16, -0.1); cup(k, 0.22, -0.0);
  }
});
/** Colours (sRGB, 0xBBGGRR) of blankets, towels and covers. */
const CLOTH = [0x3a3eb0, 0x966038, 0x5a7a48, 0x5c94bc, 0x74507a, 0x8c8450], COVERS = [0x5a3a22, 0x2c2c9a, 0x3a7a4a, 0x4a4a4e, 0x30a0d8, 0x8a5a30, 0x6a3a8a, 0xd8dce0];

const KINDS = ['book', 'laptop', 'map', 'guitar', 'rug', 'towel', 'basket', 'bread', 'melon'] as const; type Kind = (typeof KINDS)[number];
/** Model, first slot, slots, and how far away it can be seen. */ const SPEC: Record<Kind, [() => Geo[], number, number, number[], number]> = { book: [book, 20, 60, [5], 0], laptop: [laptop, 6, 80, [7], 0], map: [map, 6, 70, [6], 0], guitar: [guitar, 3, 110, [14], 60], rug: [rug, 24, 240, [26], 0], towel: [towel, 20, 200, [22], 0], basket: [basket, 24, 110, [14], 40], bread: [() => food(0), 14, 60, [12], 25], melon: [() => food(1), 14, 60, [12], 25] };
/** Between Objects.addModel and finish(). */
export function spareSlots(obj: Objects): Record<Kind, { model: number; first: number; n: number }> { return Object.fromEntries(KINDS.map((k) => { const [make, slots, maxDist, lodDist, shadow] = SPEC[k]; return [k, { model: obj.addModel(`spare.${k}`, make(), { lodDist, maxDist, shadow }), first: obj.reserve(slots), n: 0 }]; })) as Record<Kind, { model: number; first: number; n: number }>; }

/** What the page needs of the simulation here. */ export interface Rugs { readonly rugs: Float32Array; onRug(k: number): boolean }
export class Spare {
  private readonly l: V3 = [0, 0, 0]; private readonly r: V3 = [0, 0, 0]; private laid = new Uint8Array(0); private readonly leaning: number[] = []; private readonly calm = new Map<number, Float32Array>(); private tick = 0;
  /** Called when a blanket is put down or taken up, for the blades of grass under it. */ press: ((list: Float32Array[]) => void) | null = null;
  constructor(private readonly obj: Objects, private readonly slots: Record<Kind, { model: number; first: number; n: number }>) {}

  /** Before the crowd is drawn: whoever sits in a garden chair leans back in it (PedState.done of somebody on a seat). */
  before(s: PedState, crowd: Crowd): void {
    for (const i of this.leaning) crowd.tilt[i * 2] = 0; this.leaning.length = 0; for (let i = 0; i < s.count; i++) if (s.done[i] === LEANS && (s.action[i] === ACT.Sit || s.action[i] === SPARE.Read || s.action[i] === SPARE.SitPhone || s.action[i] === SPARE.Type)) { crowd.tilt[i * 2] = 0.36; this.leaning.push(i); }
  }
  private put(k: Kind, x: number, y: number, z: number, yaw: number, pitch: number, size = 1, tint = 0xffffff, seed = 0.5): void {
    const m = this.slots[k]; if (m.n >= SPEC[k][1]) return; const f = this.obj.floats, u = this.obj.uints, o = (m.first + m.n++) * 16; f[o] = f[o + 4] = x; f[o + 1] = f[o + 5] = y; f[o + 2] = f[o + 6] = z; f[o + 3] = f[o + 7] = yaw; f[o + 8] = f[o + 9] = size; f[o + 10] = pitch; f[o + 11] = 0; u[o + 12] = tint >>> 0; u[o + 13] = 0; f[o + 14] = seed; f[o + 15] = 0;
  }
  /** Between two hands: the palms are beside its edges, a little below its middle (tools/people/grips.ts). */
  private sheet(k: Kind, z: SheetSize, x: number, y: number, w: number, yaw: number, lean: number, tint = 0xffffff, seed = 0.5): void { const a = z.steep + lean, c = Math.cos(a), s = Math.sin(a), on = z.low * c - z.lift * s; this.put(k, x - Math.sin(yaw) * on, y + z.low * s + z.lift * c, w - Math.cos(yaw) * on, yaw, a, 1, tint, seed); }
  update(s: PedState, crowd: Crowd, cam: { x: number; y: number; z: number; yaw: number }, sim: Rugs): void {
    const { l, r } = this; this.tick++; for (const k of KINDS) this.slots[k].n = 0;
    for (let i = 0; i < s.count; i++) {
      const a = s.action[i]!; if (a !== SPARE.Read && a !== SPARE.GrassRead && a !== SPARE.Type && a !== SPARE.Map && a !== SPARE.Guitar) continue; const x = s.x[i]! - cam.x, z = s.z[i]! - cam.z; if (x * x + z * z > 12100 || crowd.settling(i) || !crowd.grip(i, 'leftHand', l) || !crowd.grip(i, 'rightHand', r)) continue;
      const id = s.id[i]!, mx = (l[0] + r[0]) / 2, my = (l[1] + r[1]) / 2, mz = (l[2] + r[2]) / 2, yaw = Math.atan2(-(r[2] - l[2]), r[0] - l[0]), tint = COVERS[id % COVERS.length]!, lean = crowd.tilt[i * 2]!;
      if (a === SPARE.Type) { const b = s.yaw[i]!; this.put('laptop', mx - Math.sin(b) * 0.05, my - 0.045, mz - Math.cos(b) * 0.05, b, lean); } else if (a === SPARE.Map) this.sheet('map', SHEET_MAP, mx, my, mz, yaw, 0); else if (a !== SPARE.Guitar) this.sheet('book', BOOK, mx, my, mz, yaw, lean, tint, (id * 0.618) % 1);
      else { // both hands move, the guitar hardly does
        let q = this.calm.get(id); const t = q ? Math.min(1, crowd.dt * 0.9) : 1; if (!q) this.calm.set(id, (q = new Float32Array(6))); for (let k = 0; k < 3; k++) { q[k] = q[k]! + (l[k]! - q[k]!) * t; q[k + 3] = q[k + 3]! + (r[k]! - q[k + 3]!) * t; } const b = s.yaw[i]!, w = 0.16; this.put('guitar', q[3]! + (q[0]! - q[3]!) * w + Math.sin(b) * 0.03, q[4]! + (q[1]! - q[4]!) * w, q[5]! + (q[2]! - q[5]!) * w + Math.cos(b) * 0.03, b, 0);
      }
    }
    // what lies on the grass stays until nobody looks
    const R = sim.rugs, n = R.length / RUG.size; if (this.laid.length !== n) this.laid = new Uint8Array(n); let news = false; const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    for (let k = 0; k < n; k++) {
      const o = k * RUG.size, x = R[o]!, z = R[o + 1]!, dx = x - cam.x, dz = z - cam.z, d = dx * dx + dz * dz; if (d > 57600) { if (this.laid[k]) { this.laid[k] = 0; news = true; } continue; }
      if (((this.tick + k) & 7) === 0 || !this.laid[k]) { const on = sim.onRug(k); if (on !== !!this.laid[k] && (on || d > 40000 || dx * fx + dz * fz < -3)) { this.laid[k] = on ? 1 : 0; news = true; } } if (!this.laid[k]) continue;
      const yaw = R[o + 2]!, pitch = R[o + 3]!, kind = R[o + 4]!, own = R[o + 7]!, y = CURB_H + landAt(x, z) + R[o + 8]!, tint = CLOTH[Math.floor(own * 997) % CLOTH.length]!, c = Math.cos(yaw), q = Math.sin(yaw);
      if (kind === RUG.Towel) { this.put('towel', x, y, z, yaw, pitch, 1, tint, own); continue; } this.put('rug', x, y, z, yaw, pitch, kind === RUG.Pair ? 0.84 : 1, tint, own); if (kind === RUG.Pair) continue;
      const side = kind === RUG.Side, on = (what: Kind, lx: number, lz: number, turn: number): void => this.put(what, x + lx * c + lz * q, y + pitch * -lz, z - lx * q + lz * c, yaw + turn, pitch); on(own * 31 % 1 < 0.5 ? 'bread' : 'melon', side ? 0.12 : 0, side ? 0.3 : 0, own * 40); on('basket', side ? 0.2 : R[o + 6] === 2 ? 0.16 : -0.86, side ? 0.88 : R[o + 6] === 2 ? -0.88 : -0.22, side || R[o + 6] === 2 ? 0.2 : 1.4);
    }
    if (news && this.press) this.press(Array.from({ length: n }, (_, k) => k).filter((k) => this.laid[k]).map((k) => R.subarray(k * RUG.size, (k + 1) * RUG.size)));
    for (const k of KINDS) { const m = this.slots[k]; this.obj.setDynamic(m.model, m.first, m.n); } if (this.calm.size > 12) this.calm.clear();
  }
}
/** PedState.done of somebody who leans back in a garden chair. */ export const LEANS = 1;
