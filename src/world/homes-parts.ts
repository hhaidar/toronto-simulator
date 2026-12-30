/**
 * The low and small things before houses: paths, garden walls, short steps, flat door stones, numbers, mailboxes, mats and flower pots.
 * Put together in tiles, so that a whole street of them is a handful of draw calls. Runs in workers/gardens.ts.
 */
import { type Geo, rng, type V2 } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import { Kit, type Lod } from '../models/props/kit.ts';
import { text } from '../models/props/lettering.ts';
import { PART, RISE, TREAD, type HomesFile } from './homes-types.ts';
import { SUBURB, type Part } from './suburb-parts.ts';

type Row = [kind: number, x: number, y: number, z: number, yaw: number, a?: number, b?: number, c?: number, tint?: number];
/** What stands in a tile. */ export interface Plot { x: number; z: number; list: Row[] }
const TILE = 64; // see HOME_LODS

const D = {
  step: defineMaterial('yard.step', { color: [0.63, 0.61, 0.57], rough: 0.88, tex: 'concrete' }), coping: defineMaterial('yard.coping', { color: [0.6, 0.58, 0.53], rough: 0.86, tex: 'limestone' }), rail: defineMaterial('home.iron', { color: [0.03, 0.03, 0.032], rough: 0.66 }),
  paver: defineMaterial('yard.paver', { color: [0.42, 0.27, 0.21], rough: 0.92, tex: 'pavers_brick' }), border: defineMaterial('yard.border', { color: [0.3, 0.2, 0.165], rough: 0.92, tex: 'brick_dark' }), plateDark: defineMaterial('yard.plate.dark', { color: [0.03, 0.035, 0.045], rough: 0.25, coat: 0.6, noSnow: true }), plateWhite: defineMaterial('yard.plate.white', { color: [0.86, 0.85, 0.81], rough: 0.25, coat: 0.6, noSnow: true }), plateBlue: defineMaterial('yard.plate.blue', { color: [0.045, 0.1, 0.26], rough: 0.22, coat: 0.7, noSnow: true }),
  ink: defineMaterial('yard.ink', { color: [0.025, 0.025, 0.028], rough: 0.5, noSnow: true }), pale: defineMaterial('yard.pale', { color: [0.84, 0.82, 0.76], rough: 0.45, noSnow: true }), brass: defineMaterial('yard.brass', { color: [0.7, 0.5, 0.2], rough: 0.32, metal: 0.9, noSnow: true }),
  coir: defineMaterial('yard.coir', { color: [0.24, 0.165, 0.1], rough: 1, tex: 'soil', texSize: 0.5, noSnow: true }), coirDark: defineMaterial('yard.coir.dark', { color: [0.045, 0.042, 0.04], rough: 1, noSnow: true }), earth: defineMaterial('yard.earth', { color: [0.1, 0.07, 0.05], rough: 1, tex: 'soil' }), crate: defineMaterial('yard.crate', { color: [0.42, 0.32, 0.22], rough: 0.85, tex: 'wood_planks', texSize: 2 }),
};
/** Garden walls come in a handful of bricks; the one nearest to the house's is taken. */
const BRICKS: [number, number, number, number][] = [[128, 62, 46, defineMaterial('yard.brick.red', { color: [0.5, 0.25, 0.19], rough: 0.93, tex: 'brick_red' })], [92, 48, 40, defineMaterial('yard.brick.brown', { color: [0.35, 0.2, 0.16], rough: 0.93, tex: 'brick_red' })], [176, 148, 108, defineMaterial('yard.brick.buff', { color: [0.68, 0.57, 0.42], rough: 0.93, tex: 'brick_buff' })], [190, 188, 182, defineMaterial('yard.brick.white', { color: [0.74, 0.73, 0.7], rough: 0.85, tex: 'brick_buff' })], [70, 72, 76, defineMaterial('yard.brick.dark', { color: [0.23, 0.235, 0.25], rough: 0.9, tex: 'brick_dark' })]];
const bands = (c: number): [number, number, number] => [c & 255, (c >> 8) & 255, (c >> 16) & 255], brick = (c: number): number => { const [r, g, b] = bands(c); return BRICKS.reduce((best, q) => ((q[0] - r) ** 2 + (q[1] - g) ** 2 + (q[2] - b) ** 2 < (best[0] - r) ** 2 + (best[1] - g) ** 2 + (best[2] - b) ** 2 ? q : best))[3]; };
/** Things that come in a few colours have a material for each. */
const painted = (kind: string, c: number, rough: number, tex?: 'concrete'): number => defineMaterial(`yard.${kind}.${c}`, { color: bands(c).map((v) => v / 255) as [number, number, number], rough, ...(tex ? { tex } : { coat: rough < 0.5 ? 0.4 : 0 }) });

const slabs = (k: Kit, len: number, wide: number, tint: number): void => { k.mat(painted('slab', tint, 0.9, 'concrete')); if (!k.near) { k.box(0, 0.011, -len / 2, wide, 0.026, len, 0, 'y'); return; } const n = Math.max(1, Math.round(len / 1.25)), l = len / n; for (let i = 0; i < n; i++) k.box(0, 0.011, -(i + 0.5) * l, wide, 0.026, l - 0.012, 0.007, 'y'); };
const paved = (k: Kit, len: number, wide: number): void => { k.mat(D.paver).box(0, 0.011, -len / 2, wide - 0.2, 0.026, len, 0, 'yxX'); k.mat(D.border); for (const s of [-1, 1]) k.box(s * (wide / 2 - 0.05), 0.013, -len / 2, 0.1, 0.032, len, k.near ? 0.005 : 0, 'y'); };
/** Broken stone: rows of one or two pieces, no two alike. */
const flags = (k: Kit, len: number, wide: number, tint: number, seed: number): void => {
  if (!k.near) { k.mat(painted('slab', tint, 0.9, 'concrete')).box(0, 0.011, -len / 2, wide - 0.04, 0.026, len, 0, 'y'); return; }
  const R = rng(Math.floor(seed * 1e9)), tones = [0.92, 1, 1.08].map((f) => bands(tint).map((v) => Math.min(255, Math.round(v * f * 0.86)))).map(([r, g, b]) => painted('slab', r! | (g! << 8) | (b! << 16), 0.9, 'concrete')), rows: number[][] = [], n = Math.max(1, Math.round(len / 0.62)), at = (i: number, x: number): V2 => [x, -((i / n) * len + (i && i < n ? rows[i]![Math.min(2, Math.max(0, Math.round((x / wide + 0.5) * 2)))]! : 0))]; for (let i = 0; i <= n; i++) rows.push([0, 1, 2].map(() => (R() - 0.5) * 0.16));
  for (let i = 0; i < n; i++) { const cut = R() < 0.66 ? (R() - 0.5) * 0.4 * wide : null, g = 0.016, parts: [number, number][] = cut === null ? [[-wide / 2, wide / 2]] : [[-wide / 2, cut], [cut, wide / 2]]; for (const [x0, x1] of parts) { const e = (R() - 0.5) * 0.09, a = at(i, x0), b = at(i, x1), c = at(i + 1, x1), d = at(i + 1, x0), lo = x0 === -wide / 2 ? R() * 0.05 : g, hi = x1 === wide / 2 ? R() * 0.05 : g, p: V2[] = [[a[0] + lo, a[1] - g], [b[0] - hi + (cut === null ? 0 : e), b[1] - g], [c[0] - hi, c[1] + g], [d[0] + lo + (x0 === cut ? e : 0), d[1] + g]]; k.mat(tones[Math.floor(R() * 3)]!); k.prism('y', p, -0.01, 0.024 + R() * 0.004, { bevel: 0.006 }); } }
};

const BUILD: Record<number, Part> = {
  ...SUBURB,
  [PART.Path]: (k, a, b, c, tint, seed) => { if (c === 1) paved(k, a, b); else if (c === 2) flags(k, a, b, tint, seed); else slabs(k, a, b, tint); },
  [PART.Wall]: (k, a, h, piers, tint) => {
    k.mat(brick(tint)).slab(0, 0, h - 0.07, 0, a, 0.2, 0, 'yY').mat(D.coping); const n = k.near ? Math.max(1, Math.round(a / 0.9)) : 1; for (let i = 0; i < n; i++) k.slab(((i + 0.5) / n - 0.5) * a, h - 0.07, h, 0, a / n - (n > 1 ? 0.008 : 0), 0.27, 0.012, 'y');
    for (const s of [-1, 1]) if (piers & (s < 0 ? 1 : 2)) { const x = s * (a / 2 - 0.16); k.mat(brick(tint)).slab(x, 0, h + 0.1, 0, 0.33, 0.33, 0, 'yY').mat(D.coping).slab(x, h + 0.1, h + 0.165, 0, 0.42, 0.42, 0.014); if (k.near) k.move(x, h + 0.165, 0, (q) => q.prism('y', q.rr(0.36, 0.36, 0), 0, 0.07, { scale: 0.12 })); }
  },
  [PART.Steps]: (k, a, _b, _c, tint) => {
    k.mat(painted('step', tint, 0.88, 'concrete')); const r = RISE / 3; k.slab(0, 0, RISE - 0.004, -0.21, a, 0.42, 0.012, 'yZ'); for (let i = 0; i < 2; i++) k.slab(0, 0, r * (2 - i) - 0.003, -0.42 - TREAD * (i + 0.5), a, TREAD, 0.012, 'yZ'); if (!k.mid) return;
    const x = a / 2 - 0.07, z1 = -0.42 - TREAD * 1.6; k.mat(D.rail).tube(k.fillet([[x, RISE + 0.86, -0.02], [x, RISE + 0.86, -0.36], [x, r + 0.86, z1], [x, r + 0.7, z1 - 0.05]], 0.05), 0.019, 9, true).cyl([x, RISE - 0.01, -0.34], [x, RISE + 0.86, -0.34], 0.014, 0.014, 8).cyl([x, r - 0.01, z1 + 0.02], [x, r + 0.87, z1 + 0.02], 0.014, 0.014, 8); if (k.near) k.tube([[x, RISE + 0.45, -0.34], [x, r + 0.45, z1 + 0.02]], 0.009, 6);
  },
  [PART.Plate]: (k, a, b, _c, tint) => { k.mat(painted('step', tint, 0.88, 'concrete')).slab(0, -0.002, 0.018, -b / 2, a, b, 0.006, 'yZ'); },
  [PART.Number]: (k, a, h, single, tint, seed) => {
    if (!k.mid || (single && !k.near)) return; const s = String(a), wide = s.length * h * 0.72; if (single) { k.mat(seed < 0.4 ? D.brass : tint > 0x808080 ? D.pale : D.ink); k.front(0, 0, -0.012, (q) => text(q, s, 0, -h * 0.6, h * 1.2, { align: 'c', weight: 1 })); return; }
    const style = Math.floor(seed * 3); k.mat([D.plateDark, D.plateWhite, D.plateBlue][style]!); if (!k.near) { k.box(0, 0, -0.006, wide + 0.09, h + 0.075, 0.012, 0, 'xXyYZ'); return; } k.box(0, 0, -0.006, wide + 0.09, h + 0.075, 0.012, 0.005, 'Z').mat(style === 1 ? D.ink : D.pale).front(0, 0, -0.0135, (q) => text(q, s, 0, -h / 2, h, { align: 'c', weight: 0.95 }));
  },
  [PART.Mailbox]: (k, _a, _b, c, tint) => {
    if (!k.mid) return; k.mat(painted('box', tint, 0.38)); if (c === 1) { k.box(0, 0, -0.055, 0.25, 0.36, 0.1, 0.01, 'Z').prism('x', [[-0.0, 0.18], [0, 0.225], [-0.118, 0.19], [-0.118, 0.178]], -0.135, 0.135); if (k.near) k.mat(D.ink).box(0, 0.12, -0.106, 0.18, 0.018, 0.003, 0).mat(D.brass).ball([0, -0.07, -0.107], 0.008, 8, 5); return; }
    k.box(0, -0.02, -0.055, 0.37, 0.19, 0.1, 0.01, 'Z').prism('x', [[0, 0.075], [0, 0.135], [-0.075, 0.125], [-0.125, 0.078], [-0.122, 0.06], [-0.112, 0.075]], -0.195, 0.195, { crease: 50 }); if (k.near && c === 0) for (const s of [-1, 1]) k.mat(D.rail).tube([[s * 0.1, -0.115, -0.02], [s * 0.1, -0.17, -0.03], [s * 0.1, -0.185, -0.07], [s * 0.1, -0.16, -0.1]], 0.005, 6); if (k.near && c === 2) k.mat(D.brass).box(0, -0.02, -0.107, 0.1, 0.03, 0.003, 0);
  },
  [PART.Mat]: (k, a, _b, c) => { if (!k.mid) return; k.mat(c === 1 ? D.coirDark : D.coir).box(0, 0.007, -0.02, a, 0.016, 0.44, 0.003, 'y'); if (k.near && c === 2) k.mat(D.coirDark).box(0, 0.0152, -0.19, a - 0.06, 0.001, 0.018, 0, 'xXyzZ').box(0, 0.0152, 0.15, a - 0.06, 0.001, 0.018, 0, 'xXyzZ').box(-a / 2 + 0.04, 0.0152, -0.02, 0.018, 0.001, 0.36, 0, 'xXyzZ').box(a / 2 - 0.04, 0.0152, -0.02, 0.018, 0.001, 0.36, 0, 'xXyzZ'); },
  [PART.Pot]: (k, s, _b, c, tint) => {
    if (c === 2) { k.mat(D.crate); const w = 0.31 * s, h = 0.28 * s; if (k.near) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { k.plank(e * w / 2, h * (i + 0.5) / 3, 0, 0.016, h / 3 - 0.006, w, i + e, 0.002); k.plank(0, h * (i + 0.5) / 3, e * w / 2, w + 0.016, h / 3 - 0.006, 0.016, i + e + 5, 0.002); } else k.slab(0, 0, h, 0, w, w, 0, 'yY'); k.mat(D.earth).box(0, h - 0.03, 0, w - 0.01, 0.002, w - 0.01, 0, 'xXyzZ'); return; }
    k.mat(painted(c ? 'glazed' : 'pot', tint, c ? 0.22 : 0.85)); const p: V2[] = c ? [[0.09, 0], [0.13, 0.05], [0.158, 0.14], [0.15, 0.22], [0.128, 0.255], [0.15, 0.285], [0.138, 0.285], [0.118, 0.255]] : [[0.092, 0], [0.128, 0.205], [0.146, 0.207], [0.152, 0.27], [0.138, 0.27], [0.132, 0.235]]; k.turn(0, 0, p.map(([r, y]): V2 => [r * s, y * s]), 18); k.mat(D.earth).turn(0, 0, [[0.134 * s, 0.24 * s], [0, 0.246 * s]], 12);
  },
};

/** Sorts everything into tiles. Afterwards all materials are known that any of them will need: the page fixes its table before anybody sees anything. */
export function plotsOf(h: HomesFile): Plot[] {
  const spot = (v: number): number => Math.floor(v / TILE), tiles = new Map<string, Plot>(), tried = new Set<string>();
  for (const p of h.parts as Row[]) {
    const [kind, x, , z, , , , c = 0, tint = 0] = p; if (!BUILD[kind]) continue; const i = spot(x), k = spot(z), key = `${i},${k}`, t = tiles.get(key); if (t) t.list.push(p); else tiles.set(key, { x: (i + 0.5) * TILE, z: (k + 0.5) * TILE, list: [p] });
    const look = `${kind} ${c} ${tint}`; if (!tried.has(look)) { tried.add(look); for (const seed of [0.2, 0.5, 0.8]) for (const l of [0, 1, 2] as const) BUILD[kind]!(new Kit(l), 1, 1, c, tint, seed); }
  } return [...tiles.values()];
}
/** How far a tile reaches around its middle, from which height to which: enough for all that is in it. */
export function boundsOf({ x: X, z: Z, list }: Plot): [r: number, lo: number, hi: number] { let r = 0, lo = Infinity, hi = -Infinity; for (const [kind, x, y, z, , a = 0, b = 0] of list) { r = Math.max(r, Math.hypot(x - X, z - Z) + Math.min(60, a) + 1.2); lo = Math.min(lo, y - 0.4); hi = Math.max(hi, y + (SUBURB[kind] ? 4 : Math.min(4, b) + 1.8)); } return [r, lo, hi]; }
/** Puts a tile together the way it looks from near by (0), from across the street or from the next corner. */
export function grow({ x: X, z: Z, list }: Plot, lod: Lod): Geo {
  const k = new Kit(lod); for (const [kind, x, y, z, yaw, a = 0, b = 0, c = 0, tint = 0] of list) { const s = Math.sin(x * 12.9 + z * 78.2) * 43758.5, seed = s - Math.floor(s); k.move(x - X, y, z - Z, (q) => BUILD[kind]!(q, a, b, c, tint, seed), yaw); } return k.g;
}
