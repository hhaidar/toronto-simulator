/**
 * The old houses of the Royal Ontario Museum. East wing on Queen's Park, 1933 (Chapman and Oxley): rough coursed sandstone with cut stone round deep window
 * bays, gabled ends, and in the middle the entrance under a great carved arch. West wing on Philosopher's Walk, 1914 (Darling and Pearson): yellow brick and
 * terracotta, twin arched windows, a cornice on little arches. Between them the galleries and the workshops of the 1980s, plain and flat.
 * Heights and widths were measured on the photographs with the cameras worked out for the Crystal. The carving is of our own making, no copy.
 */
import { Geo, rng, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Face, arch, archivolt, band, boss, circle, inset, rect, reveal, ringRect, sheet, slab, steps, sweep, text, rail } from './kit.ts';
import { GL, L } from './mats.ts';
import { A, R, each, romanesque, type Op, type Skin } from './romanesque.ts';

const STONE = defineMaterial('lm.rom.stone', { color: [0.615, 0.535, 0.43], rough: 0.92, tex: 'limestone' }), CUT = defineMaterial('lm.rom.cut', { color: [0.665, 0.6, 0.5], rough: 0.86, tex: 'limestone' });
const SKIN: Skin = {
  stone: STONE, trim: CUT, carve: defineMaterial('lm.rom.carved', { color: [0.65, 0.585, 0.48], rough: 0.9, tex: 'plaster' }), frame: defineMaterial('lm.rom.sash', { color: [0.15, 0.135, 0.11], rough: 0.55, metal: 0.3 }),
  slate: defineMaterial('lm.rom.roof', { color: [0.37, 0.335, 0.315], rough: 0.6, metal: 0.25, tex: 'metal_corrugated', texSize: 6 }), copper: defineMaterial('lm.rom.coping', { color: [0.49, 0.36, 0.315], rough: 0.5, metal: 0.4 }),
};
const BRICK = defineMaterial('lm.rom.brick', { color: [0.56, 0.465, 0.31], rough: 0.92, tex: 'brick_buff' }), TERRA = defineMaterial('lm.rom.terracotta', { color: [0.67, 0.6, 0.49], rough: 0.75, tex: 'plaster' });
const RHOMB = defineMaterial('lm.rom.rhomb', { color: [0.36, 0.25, 0.2], rough: 0.8 }), PINK = defineMaterial('lm.rom.pink', { color: [0.61, 0.52, 0.435], rough: 0.85 }), PRECAST = defineMaterial('lm.rom.precast', { color: [0.565, 0.5, 0.42], rough: 0.9, tex: 'concrete_wall' }), DECK = defineMaterial('lm.rom.deck', { color: [0.5, 0.49, 0.47], rough: 0.95, tex: 'roof_gravel' });
const LEAD = defineMaterial('lm.rom.lead', { color: [0.34, 0.35, 0.37], rough: 0.6, metal: 0.3 }), BANNER = defineMaterial('lm.rom.banner', { color: [0.035, 0.13, 0.27], rough: 0.85 }), STEP = defineMaterial('lm.rom.step', { color: [0.62, 0.575, 0.5], rough: 0.85, tex: 'limestone' });
/** Leaded glass over the entrance, blue by day, a warm hall behind it by night. */
const LEADED = defineMaterial('lm.rom.leaded', { color: [0.07, 0.17, 0.24], rough: 0.16, noSnow: true, emissive: [0.4, 0.62, 0.85], emit: 0.13, channel: Emit.Interior });
const E = romanesque(SKIN), W = romanesque({ ...SKIN, stone: BRICK, trim: TERRA, carve: TERRA, slate: DECK });

/** `at`: where the bays of both wings stand; their dress is drawn once and set there. */
export interface Out { g: Geo; /** drawn from nearby only */ fine: Geo; /** the same for the south end of the east wing */ south?: Geo; hi: boolean; at: Record<'stone' | 'brick' | 'balcony', [number, number, number, number][]> }
/** Place of a bay for the list of copies: its middle on the wall, turned the way the wall looks. */
const place = (f: Face, u: number): [number, number, number, number] => { const p = f.p(u, 0); return [p[0], p[1], p[2], Math.atan2(f.nx, f.nz)]; };
const ZERO = new Face([0, 0, 0], 1, 0, 1);
/** Wall with fields of cut stone in it; every field has its own openings and lies `d` before or behind the rough stone. */
function walls(o: Out, f: Face, out: V2[], ops: Op[], fields: { r: [number, number, number, number]; d: number; ops: Op[] }[] = []): void {
  const { g, hi } = o, own = fields.map((q) => rect(...q.r)); if (!hi) { E.wall(g, false, f, 0, 1, [...ops, ...fields.flatMap((q) => q.ops)], { out }); return; }
  E.wall(g, true, f, 0, 0, ops, { out, cut: own });
  fields.forEach((q, i) => { const s = f.sub(0, f.len, 0, q.d); g.use(CUT); if (q.d < 0) reveal(g, f, own[i]!, 0, q.d); else boss(g, f, own[i]!, 0, q.d, [], false); E.wall(g, true, s, 0, 0, q.ops, { out: own[i]!, mat: CUT }); });
}
/** Three lights side by side: middle, width of one, distance. */
const three = (u: number, w: number, s: number, v: number, t: number, x: number[], n = 3): Op[] => each(Array.from({ length: n }, (_, i) => u + (i - (n - 1) / 2) * s), (q) => R(q, w, v, t, { x, m: 1, bare: true, deep: 0.3 }));
const small = (u: number, v: number, n = 3): Op[] => each(Array.from({ length: n }, (_, i) => u + (i - (n - 1) / 2) * 0.98), (q) => A(q, 0.56, v, v + 1.05, { r: 0.13, h: 0.13, bare: true }));
/** Flat copper-clad top of a wall. */
const coping = (g: Geo, path: number[], y: number, closed = false): void => { g.use(SKIN.copper); sweep(g, path, closed, [[0, -0.3], [0.1, -0.26], [0.12, -0.02], [0.2, 0], [0.2, 0.17], [-0.5, 0.24]], y); };
const plinth = (g: Geo, path: number[], hi: boolean, closed = false): void => { g.use(CUT); sweep(g, path, closed, hi ? [[0.2, 0], [0.2, 0.86], [0.1, 0.98], [0.1, 2.3], [0.02, 2.46]] : [[0.12, 0], [0.12, 2.4], [0, 2.46]], 0.1, false); };

/** A small figure in a long robe, one metre high, half a metre wide, of our own drawing: folds, shoulders, a head and no more. `sit`: with a hood, sitting. */
const figure = (sit: boolean): Geo => { const g = new Geo(); g.use(SKIN.carve); g.lathe(0, 0, sit ? [[0.3, 0], [0.31, 0.3], [0.2, 0.42], [0.21, 0.62], [0.12, 0.72], [0.15, 0.8], [0.13, 0.92], [0, 1]] : [[0.24, 0], [0.19, 0.3], [0.16, 0.52], [0.2, 0.72], [0.17, 0.79], [0.07, 0.82], [0.085, 0.88], [0.08, 0.96], [0, 1]], 6); if (sit) g.box(0, 0.33, 0.22, 0.46, 0.2, 0.3); else { g.box(-0.1, 0.62, 0.14, 0.24, 0.07, 0.1); } return g; };
const STANDING = figure(false), SITTING = figure(true);
/** Sets one on a wall: along it, above the ground, before it; how high, wide and deep. */
function put(g: Geo, f: Face, who: Geo, u: number, v: number, d: number, h: number, w: number, deep: number): void { const p = f.p(u, v, d); g.append(who, [f.ux * w, 0, f.uz * w, 0, 0, h, 0, 0, f.nx * deep, 0, f.nz * deep, 0, p[0], p[1], p[2], 1] as never); }
/** A frieze of them. */
function crowd(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, d: number): void { const h = v1 - v0, n = Math.max(1, Math.round((u1 - u0) / (h * 0.3))), w = (u1 - u0) / n; for (let i = 0; i < n; i++) put(g, f, STANDING, u0 + (i + 0.5) * w, v0, d, h * (0.9 + ((i * 7) % 5) * 0.022), (i % 2 ? -1 : 1) * w * 2.1, 0.4); }
/** One bay of the long front: a deep field of cut stone, tall lights above, rhombs of darker stone below them, lower lights; three little arches near the eaves. */
const bay = (u: number): { r: [number, number, number, number]; d: number; ops: Op[] } => ({ r: [u - 2.1, 2.45, u + 2.1, 11.25], d: -0.24, ops: [...three(u, 0.92, 1.24, 8.75, 11, [0.34, 0.67]), ...three(u, 0.92, 1.24, 2.95, 5.9, [0.25, 0.5, 0.75])] });
/** What stands on such a bay, for a bay in the middle of the world: near and from a little farther off. */
export function stoneBay(near: boolean): Geo {
  const g = new Geo(), f = ZERO, s = f.sub(0, 1, 0, -0.24), u = 0; g.use(CUT); slab(g, f, u - 2.3, 11.25, u + 2.3, 11.62, 0, 0.12); for (const e of [-1, 1]) slab(g, s, u + e * 0.62 - 0.12, 8.6, u + e * 0.62 + 0.12, 11.1, 0, 0.16, 'tb'); slab(g, s, u - 2.08, 6.15, u + 2.08, 6.4, 0, 0.1, 'lr'); slab(g, s, u - 2.08, 8.45, u + 2.08, 8.62, 0, 0.12, 'lr');
  g.use(RHOMB); for (let i = 0; i < 9; i++) { const c = u - 1.72 + i * 0.43, v = 7.62 + (i % 2) * 0.26, a = 0.13, b = 0.22, at = (x: number, y: number) => s.p(x, y, 0.008); g.quad(at(c, v - b), at(c + a, v), at(c, v + b), at(c - a, v)); } if (!near) return g;
  g.use(SKIN.carve); for (let i = 0; i < 11; i++) { const c = u - 2.05 + i * 0.41; slab(g, f, c - 0.13, 11.3, c + 0.13, 11.58, 0.12, 0.17, 'b'); } E.relief(g, s, u - 2, 6.42, u + 2, 6.82, 0.006, 0.05, 0.2, 0.4);
  g.use(CUT); for (const e of [-1, 1]) { const q = f.p(u + e * 1.96, 0, -0.14); g.lathe(q[0], q[2], [[0.12, 2.5], [0.12, 10.85], [0.2, 11.2]], 7); } return g;
}

/** Gabled end of the east wing, the same on Bloor Street and towards the south: two flat corner blocks, between them a gable a little behind, an arch over three lights. */
function gableEnd(o: Out, f: Face, banner: boolean): void {
  const { g, fine, hi } = o, c = 10.1, m = f.sub(0, f.len, 0, -0.6), T = 17.9, S = 19.3;
  walls(o, f, [[0, 0.1], [4.9, 0.1], [4.9, T], [0, T]], banner ? [] : small(2.45, 13.2, 1)); walls(o, f, [[15.3, 0.1], [20.2, 0.1], [20.2, T], [15.3, T]], small(17.6, 13.2, 1)); g.use(STONE); for (const [u, a, b] of [[4.9, -0.6, 0], [15.3, 0, -0.6]] as const) g.quad(f.p(u, 0.1, a > b ? -0.6 : 0), f.p(u, 0.1, a > b ? 0 : -0.6), f.p(u, T, a > b ? 0 : -0.6), f.p(u, T, a > b ? -0.6 : 0));
  walls(o, m, [[4.9, 0.1], [15.3, 0.1], [15.3, T], [16.7, T], [16.7, S], [14.3, S], [c, 21.2], [5.9, S], [3.5, S], [3.5, T], [4.9, T]], [], [{ r: [c - 2.55, 6.95, c + 2.55, 12.05], d: 0.05, ops: three(c, 1.14, 1.52, 7.1, 11.1, [0.2, 0.4, 0.6, 0.8]) }, { r: [c - 2.5, 2.46, c + 2.5, 5.5], d: 0.05, ops: three(c, 1.14, 1.48, 2.75, 5, [0.33, 0.67]) }]);
  if (!hi) { g.use(SKIN.carve); sheet(g, m, arch(c - 2.6, 12.05, c + 2.6, 12.1, 2.6, 6), [], 0.14); return; }
  // tympanum with three niches, two rings of stone round it, twisted columns on both sides
  g.use(CUT); const half = arch(c - 2.4, 12.05, c + 2.4, 12.06, 2.4, 12); sheet(g, m, half, [], 0.07); archivolt(g, m, c, 12.05, 2.38, 0.24, 0.2, 14); g.use(SKIN.carve); archivolt(g, m, c, 12.05, 2.62, 0.6, 0.3, 14, 12.05, true); g.use(CUT); for (const [u, r] of [[-1.35, 0.45], [0, 0.58], [1.35, 0.45]] as const) { const top = 12.95 + (u ? 0 : 0.35), l = arch(c + u - r, 12.35, c + u + r, top, r, 8); fine.use(CUT); band(fine, m, inset(l, -0.1), l, 0.13); crowd(fine, m, c + u - r * 0.8, c + u + r * 0.8, 12.38, top + r * 0.55, 0.07); }
  fine.use(SKIN.carve); E.relief(fine, m, c - 2.5, 11.22, c + 2.5, 11.98, 0.056, 0.1, 0.2, 0.42); fine.use(SKIN.carve); for (let i = 0; i < 26; i++) { const a = Math.PI * ((i + 0.5) / 26), q = 2.92, p = m.p(c + Math.cos(a) * q, 12.05 + Math.sin(a) * q, 0.3); fine.ellipsoid(p, [0.15, 0.15, 0.09], 5, 3); }
  for (const s of [-1, 1]) { E.cluster(fine, true, m, c + s * 2.95, 7, 12.05, 1, 0.22, 0.02, 0.6); g.use(CUT); slab(g, m, c + s * 0.76 - 0.16, 7.1, c + s * 0.76 + 0.16, 11.2, 0.05, 0.24, 'tb'); slab(g, m, c + s * 0.74 - 0.14, 2.7, c + s * 0.74 + 0.14, 5.05, 0.05, 0.12, 'tb'); }
  g.use(CUT); slab(g, m, c - 3.3, 6.72, c + 3.3, 6.98, 0, 0.3); boss(g, m, [[c, 16.75], [c + 0.62, 17.1], [c + 0.62, 18], [c, 18.4], [c - 0.62, 18], [c - 0.62, 17.1]], 0, 0.06);
  if (banner) { g.use(BANNER); slab(g, f, 0.45, 3.1, 4.6, 17.1, 0.1, 0.14); g.use(L.panelWhite); text(g, f, 'ROM', 2.52, 4.3, 0.95, { d: 0.15, center: true, weight: 0.2 }); }
}

const EX = [-50.3, -30.1] as const, Z0 = 32.4, Z1 = 172, MID = 102.2;
export function eastWing(o: Out): void {
  const { g, hi } = o, bays = Array.from({ length: 7 }, (_, i) => 2.4 + i * 6.9);
  for (const s of [0, 1]) {
    const za = s ? Z1 - 9.2 : Z0, zb = za + 9.2, ring = ringRect(EX[0], za, EX[1], zb), fs = Face.ring(ring), end = s ? 1 : 3, T = 17.9; gableEnd(s && o.south ? { ...o, fine: o.south } : o, fs[end]!, !s);
    // sides of the end block
    const e = fs[2]!, c = s ? 3.8 : 5.25; walls(o, e, [[0, 0.1], [9.2, 0.1], [9.2, T], [0, T]], small(c, 13.1, 2), [{ r: [c - 1.45, 7.3, c + 1.45, 11.6], d: -0.1, ops: three(c, 1.02, 1.4, 7.65, 11.2, [0.25, 0.5, 0.75], 2) }, { r: [c - 1.45, 2.46, c + 1.45, 5.55], d: -0.1, ops: three(c, 1.02, 1.4, 2.75, 5.2, [0.33, 0.67], 2) }]);
    walls(o, fs[0]!, [[0, 0.1], [9.2, 0.1], [9.2, T], [0, T]], []); g.use(DECK); g.cap(ringRect(EX[0] + 0.2, za + (s ? 0 : 0.6), EX[1] - 0.2, zb - (s ? 0.6 : 0)), T - 0.1);
    // the raised body behind the gable and its roof
    const x0 = -46.8, x1 = -33.6, z0 = s ? za : za + 0.6, z1 = s ? zb - 0.6 : zb, up = Face.ring(ringRect(x0, z0, x1, z1)); g.use(STONE); up.forEach((f, i) => { if (i !== end) sheet(g, f, i === (s ? 3 : 1) ? [[0, T - 0.2], [13.2, T - 0.2], [13.2, 19.3], [6.6, 21.2], [0, 19.3]] : rect(0, T - 0.2, f.len, 19.3)); });
    g.use(SKIN.slate); g.quad([x0, 19.3, z0], [x0, 19.3, z1], [-40.2, 21.2, z1], [-40.2, 21.2, z0]); g.quad([x1, 19.3, z1], [x1, 19.3, z0], [-40.2, 21.2, z0], [-40.2, 21.2, z1]);
    if (hi) { const z = s ? z1 : z0; coping(g, s ? [EX[0], z1 + 0.6, EX[0] + 4.9, z1 + 0.6] : [EX[1], za + 9.2, EX[1], za, EX[1] - 4.9, za], T); if (s) coping(g, [EX[1] - 4.9, zb, EX[1], zb, EX[1], za], T); else coping(g, [EX[0] + 4.9, za, EX[0], za, EX[0], za + 9.2], T);
      g.use(SKIN.copper); const q = (s ? up[1] : up[3])!; for (const [a, b] of [[[0, 19.3], [2.4, 19.3]], [[2.4, 19.3], [6.6, 21.2]], [[6.6, 21.2], [10.8, 19.3]], [[10.8, 19.3], [13.2, 19.3]]] as [V2, V2][]) { const h = 0.2; g.quad(q.p(a[0], a[1], 0.12), q.p(b[0], b[1], 0.12), q.p(b[0], b[1] + h, 0.12), q.p(a[0], a[1] + h, 0.12)); g.quad(q.p(a[0], a[1] + h, 0.12), q.p(b[0], b[1] + h, 0.12), q.p(b[0], b[1] + h, -0.35), q.p(a[0], a[1] + h, -0.35)); g.quad(q.p(b[0], b[1], 0.12), q.p(a[0], a[1], 0.12), q.p(a[0], a[1], -0.01), q.p(b[0], b[1], -0.01)); } void z; }
    // the long part up to the entrance
    const a = s ? 111.7 : zb, b = s ? za : 92.7, f = Face.from(-30.4, b, -30.4, a), us = bays.map((d) => (s ? d : f.len - d)); walls(o, f, rect(0, 0.1, f.len, 16.95), us.flatMap((u) => small(u, 13.05)), us.map(bay)); o.at.stone.push(...us.map((u) => place(f, u))); plinth(g, [-30.4, b, -30.4, a], hi); plinth(g, s ? [EX[0], zb, EX[1], zb, EX[1], za] : [EX[1], zb, EX[1], za, EX[0], za], hi);
    g.use(SKIN.copper); sweep(g, [-30.4, b, -30.4, a], false, [[0, -0.28], [0.3, -0.14], [0.34, 0.1], [-0.1, 0.16]], 16.95, false); g.use(SKIN.slate); g.quad([-30.15, 17.02, b], [-30.15, 17.02, a], [-40.2, 20.6, a], [-40.2, 20.6, b]); g.quad([-50.3, 17.02, a], [-50.3, 17.02, b], [-40.2, 20.6, b], [-40.2, 20.6, a]);
    const back = Face.from(-50.3, a, -50.3, b); g.use(STONE); sheet(g, back, rect(0, 0.1, back.len, 17.02));
  }
}

/** The field in the great arch: a tree in the middle, a shield on either side of its foot, two beasts that look at each other, leaves above. Our own drawing. */
function tympanum(g: Geo, f: Face, c: number, v: number): void {
  const e = (u: number, y: number, a: number, b: number, d = 0.12, n = 7): void => { g.ellipsoid(f.p(c + u, v + y, 0), [d, b, a], n, 4); }; g.use(SKIN.carve);
  slab(g, f, c - 0.14, v + 0.1, c + 0.14, v + 2, 0, 0.14, 'b'); for (const s of [-1, 1]) {
    e(s * 1.75, 0.95, 0.78, 0.4, 0.2, 9); e(s * 1.02, 1.32, 0.3, 0.42, 0.2); e(s * 0.84, 1.68, 0.27, 0.19, 0.18); for (const u of [1.15, 1.4, 2.12, 2.38]) e(s * u, 0.4, 0.11, 0.42, 0.13, 5); e(s * 2.56, 0.95, 0.09, 0.4, 0.09, 5);
    boss(g, f, [[c + s * 0.55 - 0.3, v + 0.95], [c + s * 0.55 - 0.3, v + 0.5], [c + s * 0.55, v + 0.1], [c + s * 0.55 + 0.3, v + 0.5], [c + s * 0.55 + 0.3, v + 0.95]], 0, 0.17);
    for (let i = 0; i < 7; i++) { const a = 0.32 + i * 0.2, r = 2.72; e(s * r * Math.cos(a), r * Math.sin(a), 0.2, 0.2, 0.12, 6); if (i > 1) e(s * 2.2 * Math.cos(a + 0.1), 2.2 * Math.sin(a + 0.1), 0.17, 0.17, 0.1, 6); }
  } for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; e(Math.cos(a) * 0.62, 2.1 + Math.sin(a) * 0.55, 0.22, 0.2, 0.14, 6); } e(0, 2.3, 0.4, 0.35, 0.17);
  // small leaves all over the ground between them
  const R = rng(1933); for (let i = 0; i < 90; i++) { const a = R() * Math.PI, r = Math.sqrt(R()) * 3.25, y = r * Math.sin(a); if (y > 0.12) e(r * Math.cos(a), y, 0.1 + R() * 0.12, 0.08 + R() * 0.1, 0.05 + R() * 0.03, 5); }
}

/** Carved field beside the steps: a frame, two wheels of leaves, lines of an inscription that nobody can read from the street. */
function plaque(g: Geo, f: Face, u: number, v: number): void {
  g.use(SKIN.carve); band(g, f, rect(u - 1.24, v - 1.27, u + 1.24, v + 1.4), rect(u - 1.12, v - 1.17, u + 1.12, v + 1.28), 0.07); for (const s of [-1, 1]) for (const [r, t] of [[0.5, 0.07], [0.3, 0.05]] as const) band(g, f, circle(u + s * 0.52, v + 0.62, r, 16), circle(u + s * 0.52, v + 0.62, r - t, 16), 0.045);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i * 1.047, p = f.p(u + s * 0.52 + Math.cos(a) * 0.15, v + 0.62 + Math.sin(a) * 0.15, 0); g.ellipsoid(p, [0.05, 0.08, 0.08], 5, 3); } for (let i = 0; i < 6; i++) slab(g, f, u - 0.98 + (i % 2) * 0.1, v - 1.1 + i * 0.19, u + 0.98 - ((i * 3) % 4) * 0.08, v - 1.02 + i * 0.19, 0, 0.03);
}

/** The middle of the east front: steps, three pairs of bronze doors under a carved frieze, three tall leaded lights, the great arch. */
export function entrance(o: Out): void {
  const { g, fine, hi } = o, X = -27, za = 92.6, zb = 111.8, T = 24, f = Face.from(X, zb, X, za), c = 9.6, F = 1.62, S0 = 15.75, r0 = 3.55, HW = 6.35;
  const ring = ringRect(-54.8, za, X, zb), [w, s, , n] = Face.ring(ring) as [Face, Face, Face, Face]; for (const q of [s, n]) walls(o, q, rect(0, 0.1, q.len, T), each([q === s ? 25.4 : 2.4], (u) => [A(u, 0.7, 13, 14.6, { r: 0.14, h: 0.12 }), R(u, 0.8, 5, 7)])); g.use(STONE); sheet(g, w, rect(0, 0.1, w.len, T));
  // side piers stand half a metre before the middle; a slit window in each
  const pier = f.sub(0, f.len, 0, 0.5); for (const e of [0, 1]) { const a = e ? c + HW : 0, b = e ? f.len : c - HW, u = (a + b) / 2; walls(o, pier, rect(a, 0.1, b, T), [R(u, 0.42, 7.4, 9.6, { bare: true })]); g.use(STONE); g.quad(f.p(b, 0.1, e ? -0 : 0.5), f.p(b, 0.1, e ? -0.5 : 0), f.p(b, T, e ? -0.5 : 0), f.p(b, T, e ? 0 : 0.5)); g.quad(f.p(a, 0.1, 0), f.p(a, 0.1, 0.5), f.p(a, T, 0.5), f.p(a, T, 0)); if (e) g.quad(f.p(f.len, 0.1, 0.5), f.p(f.len, 0.1, 0), f.p(f.len, T, 0), f.p(f.len, T, 0.5)); }
  const L3 = three(c, 1.55, 2.3, 7.1, 15.1, [], 3).map((p) => ({ ...p, m: 0, fill: LEADED, deep: 0.45 })), D3 = [-3.02, 0, 3.02].map((q) => R(c + q, 2.14, F, F + 3.1, { bare: true, deep: 0.5, fill: GL.lobby }));
  walls(o, f, rect(c - HW, 0.1, c + HW, T), [], [{ r: [c - 3.95, 7, c + 3.95, 16.75], d: -0.35, ops: L3 }, { r: [c - 6.3, F, c + 6.3, 6.9], d: 0.22, ops: D3 }]); if (!hi) { g.use(SKIN.carve); sheet(g, f, arch(c - 3.6, 16.75, c + 3.6, 16.8, 3.55, 6), [], 0.12); }
  g.use(DECK); g.cap(ringRect(-54.6, za + 0.2, X + 0.3, zb - 0.2), T - 0.1); coping(g, ring, T, true); // the lantern over the rotunda
  const oct = (r: number): number[] => Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 8 - (i * Math.PI) / 4; return [-40.8 + Math.cos(a) * r, MID + Math.sin(a) * r]; }).flat(); g.use(STONE); g.extrude(oct(6.6), T - 0.2, 27.6, {}); g.use(SKIN.copper); sweep(g, oct(6.6), true, [[0, -0.3], [0.24, -0.1], [0.26, 0.12], [0, 0.18]], 27.6); g.use(SKIN.slate); E.pyramid(g, oct(6.7), 27.7, [-40.8, 29.6, MID]); if (hi) { g.use(GL.warm); Face.ring(oct(6.62)).forEach((q) => { for (const u of [q.len * 0.3, q.len * 0.7]) sheet(g, q, arch(u - 0.45, 25.2, u + 0.45, 26.3, 0.45, 5)); }); }
  // steps down to the street, a wide landing before the doors
  g.use(STEP); const land = f.sub(c - 8.6, c + 8.6, 0, 0); g.extrude(ringRect(X - 0.5, MID - 8.6, X + 2.5, MID + 8.6), 0.1, F, { top: true }); steps(g, land.sub(0, 17.2, 0.12, 2.5), 0, 17.2, 0, 10, 0.15, 0.34, 0, true); if (!hi) return;
  // arch: carved field, rings, columns like tree trunks with rough scales
  g.use(CUT); sheet(g, f, arch(c - r0, 16.75, c + r0, 16.76, r0, 14), [], 0.05); archivolt(g, f, c, 16.75, r0 - 0.03, 0.4, 0.2, 16); g.use(SKIN.carve); archivolt(g, f, c, 16.75, r0 + 0.37, 0.95, 0.34, 18, 16.75, true); tympanum(fine, f.sub(0, f.len, 0, 0.05), c, 16.8);
  for (let i = 0; i < 34; i++) { const a = Math.PI * ((i + 0.5) / 34), q = r0 + 0.84, p = f.p(c + Math.cos(a) * q, 16.75 + Math.sin(a) * q, 0.34); fine.use(SKIN.carve); fine.ellipsoid(p, [0.17, 0.3, 0.17], 5, 3); }
  const back = f.sub(0, f.len, 0, -0.35); crowd(fine, back, c - 3.4, c + 3.4, 15.5, 16.6, 0.02); g.use(CUT); slab(g, back, c - 3.95, 15.2, c + 3.95, 15.42, 0, 0.14, 'lr');
  for (const e of [-1, 1]) { const p = f.p(c + e * 4.45, 0, 0.02); g.use(CUT); g.lathe(p[0], p[2], [[0.5, 7], [0.5, 7.25], [0.38, 7.45], [0.38, 15.2]], 12); g.use(SKIN.carve); g.lathe(p[0], p[2], [[0.38, 15.2], [0.46, 15.3], [0.44, 15.6], [0.7, 16.4], [0.74, 16.75], [0, 16.76]], 8); fine.use(SKIN.carve); for (const [y, r, n] of [[15.72, 0.56, 7], [16.2, 0.68, 7]] as const) for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI; fine.ellipsoid([p[0] + Math.cos(a) * r, y, p[2] + Math.sin(a) * r], [0.12, 0.27, 0.13], 5, 3); } for (let k = 0; k < 22; k++) for (let i = 0; i < 5; i++) { const a = -0.6 + (i + (k % 2) * 0.5) * 0.7 - 1.2 + (f.nx > 0 ? Math.PI / 2 - Math.PI / 2 : 0), x = p[0] + Math.cos(a) * 0.39, z = p[2] + Math.sin(a) * 0.39; fine.ellipsoid([x, 7.7 + k * 0.345, z], [0.035, 0.17, 0.12], 4, 2); }
    g.use(CUT); slab(g, back, c + e * 1.15 - 0.36, 7, c + e * 1.15 + 0.36, 15.2, 0, 0.12, 'tb'); E.relief(fine, back, c + e * 1.15 - 0.3, 13.9, c + e * 1.15 + 0.3, 15.1, 0.125, 0.12, 0.14, 0.5); }
  fine.use(SKIN.frame); for (const p of L3) { const a = p.u - p.w / 2, b = p.u + p.w / 2, q = f.sub(0, f.len, 0, -0.35 - 0.45 + 0.02); for (let k = 0; k < 6; k++) { const v = 7.1 + (k + 0.5) * 1.333; for (const [r, t] of [[0.68, 0.05], [0.4, 0.05]] as const) band(fine, q, circle(p.u, v, r, 14), circle(p.u, v, r - t, 14), 0.02); if (k) slab(fine, q, a, v - 0.69, b, v - 0.64, 0, 0.05, 'lr'); } for (const u of [p.u - 0.02, a + 0.04, b - 0.08]) slab(fine, q, u, 7.1, u + 0.04, 15.1, 0, 0.03, 'tb'); }
  // the frieze over the doors, piers with a seated figure of stone on each, a lead gutter
  const lo = f.sub(0, f.len, 0, 0.22); g.use(LEAD); slab(g, lo, c - 6.35, 6.86, c + 6.35, 7.02, -0.2, 0.3); g.use(CUT); slab(g, lo, c - 6.3, 6.6, c + 6.3, 6.86, 0, 0.2); for (const [u, k] of [[-3.02, 0], [0, 1], [3.02, 0]] as const) if (k) { fine.use(L.stoneDark); text(fine, lo, 'The Royal', c + u, 6.02, 0.24, { d: 0.02, center: true }); text(fine, lo, 'Ontario', c + u, 5.6, 0.24, { d: 0.02, center: true }); text(fine, lo, 'Museum', c + u, 5.18, 0.24, { d: 0.02, center: true }); } else crowd(fine, lo, c + u - 1.12, c + u + 1.12, 5.08, 6.5, 0.01);
  for (const u of [-4.55, -1.51, 1.51, 4.55]) { g.use(CUT); slab(g, lo, c + u - 0.42, F, c + u + 0.42, 7.1, 0, 0.34, 'b'); put(fine, lo, SITTING, c + u, 7.1, 0.12, 0.95, 0.8, 0.75); }
  for (const e of [-1, 1]) { const u = c + e * 5.62, a = 0.17, b = 0.235; g.use(CUT); band(g, lo, inset(rect(u - 0.6, F + 0.45, u + 0.6, F + 3.25), -0.06), rect(u - 0.6, F + 0.45, u + 0.6, F + 3.25), 0.05); for (let k = 0; k < 11; k++) for (let i = 0; i < (k % 2 ? 2 : 3); i++) { const x = u + (i - (k % 2 ? 0.5 : 1)) * a * 2, v = F + 0.68 + k * b, at = (p: number, q: number): [number, number, number] => lo.p(p, q, 0.008); fine.use(k % 2 ? RHOMB : PINK); fine.quad(at(x, v - b), at(x + a, v), at(x, v + b), at(x - a, v)); } }
  // doors: bronze frames, two leaves each
  g.use(L.brass); for (const p of D3) { const q = lo.sub(0, lo.len, 0, -0.5), a = p.u - p.w / 2, b = p.u + p.w / 2; for (const u of [a + 0.05, p.u, b - 0.05]) slab(g, q, u - 0.07, F, u + 0.07, F + 3.1, 0, 0.09, 'tb'); slab(g, q, a, F + 2.94, b, F + 3.1, 0, 0.1, 'lr'); slab(g, q, a, F, b, F + 0.24, 0, 0.08, 'lr'); for (const u of [p.u - 0.17, p.u + 0.17]) slab(fine, q, u - 0.02, F + 0.95, u + 0.02, F + 1.6, 0.06, 0.13); }
  // hand rails, banners on the piers and what is written on their stone
  for (const u of [2.4, 8.6, 14.8]) rail(g, [land.p(u, F, 2.35), land.p(u, F, 2.6), land.p(u, 0.14, 2.5 + 3.4), land.p(u, 0.14, 2.5 + 3.7)], 0.95, { metal: L.frameDark, bars: 1, every: 1.8, r: 0.024 });
  for (const e of [-1, 1]) { const u = c + e * 7.98; g.use(BANNER); slab(g, pier, u - 1.05, 10.2, u + 1.05, 20.8, 0.12, 0.16); g.use(L.panelWhite); text(g, pier, 'ROM', u, 11, 0.5, { d: 0.17, center: true, weight: 0.2 }); g.use(CUT); slab(g, pier, u - 1.3, 5.4, u + 1.3, 6.5, 0, 0.05); slab(g, pier, u - 1.42, 0.1, u + 1.42, 4.6, 0, 0.35); fine.use(L.stoneDark); text(fine, pier, e < 0 ? 'Weston' : 'Aile', u, 6.05, 0.2, { d: 0.056, center: true }); text(fine, pier, e < 0 ? 'Family wing' : 'Weston', u, 5.65, 0.2, { d: 0.056, center: true }); plaque(fine, pier.sub(0, f.len, 0, 0.35), u, 3); }
}

// ---- the wing of 1914 ---------------------------------------------------------------------------------------------------------------------
const TOP = 21.2, B = 4.32;
/** A bay of brick: window under a blind arch below, twin arched lights, and on the long front small windows under the cornice. */
const brickOps = (f: Face, u: number, door: boolean): Op[] => [R(u, 1.95, door ? 1 : 1.9, 4, { m: 1, x: door ? [] : [0.55], bare: true, deep: 0.3 }), A(u - 0.62, 0.92, 8.35, 10.35, { m: 0, x: [0.5], bare: true }), A(u + 0.62, 0.92, 8.35, 10.35, { m: 0, x: [0.5], bare: true }), ...(f.len > 30 ? [R(u - 1.08, 0.86, 14.95, 16.05, { bare: true }), R(u + 1.08, 0.86, 14.95, 16.05, { bare: true })] : [])];
/** Its terracotta: surrounds, a round eye between the arches, columns, balcony, blind arcade, corbels and rosettes of the cornice. `level` 0 from nearby, 1 from the other side of the street. */
export function brickBay(balcony: boolean, level: 0 | 1): Geo {
  const g = new Geo(), f = ZERO, u = 0, near = level === 0, N = near ? 12 : 6; g.use(TERRA);
  for (const e of [-1, 1]) slab(g, f, u + e * 1.2 - 0.22, 1.3, u + e * 1.2 + 0.22, 4.45, 0, 0.1, 'tb'); slab(g, f, u - 0.98, 4, u + 0.98, 4.45, 0, 0.08, 'lr'); archivolt(g, f, u, 4.45, 1.16, 0.36, 0.1, near ? 10 : 6, 4.45, near); slab(g, f, u - 1.62, 6.12, u + 1.62, 6.42, 0, 0.16, near ? '' : 'lr'); slab(g, f, u - 1.5, 1.6, u + 1.5, 1.9, 0, 0.2, near ? '' : 'lr');
  const eye = circle(u, 11.12, 0.27, near ? 12 : 6), field = arch(u - 1.45, 10.35, u + 1.45, 10.42, 1.45, N); sheet(g, f, field, [eye, ...[-0.62, 0.62].map((q) => arch(u + q - 0.46, 10.36, u + q + 0.46, 10.37, 0.46, near ? 6 : 4))], 0.05); g.use(GL.dark); sheet(g, f, eye, [], 0.012); g.use(TERRA); archivolt(g, f, u, 10.4, 1.44, 0.26, 0.16, N, 10.4, near);
  for (const q of [-1.4, 0, 1.4]) { if (near) { const p = f.p(u + q, 0, 0.06); g.lathe(p[0], p[2], [[0.17, 8.35], [0.12, 8.55], [0.12, 10], [0.2, 10.36]], 7); } else slab(g, f, u + q - 0.12, 8.35, u + q + 0.12, 10.36, 0, 0.12, 'tb'); } slab(g, f, u - 1.8, 8.08, u + 1.8, 8.35, 0, balcony ? 0.12 : 0.24, near ? '' : 'lr');
  if (balcony) { slab(g, f, u - 1.75, 7.25, u + 1.75, 7.45, 0, 0.72); slab(g, f, u - 1.75, 8.35, u + 1.75, 8.5, 0.5, 0.72); for (const e of [-1, 1]) { slab(g, f, u + e * 1.62 - 0.13, 7.45, u + e * 1.62 + 0.13, 8.35, 0.48, 0.74, 'tb'); slab(g, f, u + e * 1.3 - 0.13, 6.85, u + e * 1.3 + 0.13, 7.25, 0, 0.5, 't'); } for (let i = 0; i < 9; i++) { const q = u - 1.32 + i * 0.33, p = f.p(q, 0, 0.61); if (near) g.lathe(p[0], p[2], [[0.07, 7.45], [0.1, 7.7], [0.05, 8.05], [0.08, 8.35]], 6); else g.quad(f.p(q - 0.07, 7.45, 0.61), f.p(q + 0.07, 7.45, 0.61), f.p(q + 0.07, 8.35, 0.61), f.p(q - 0.07, 8.35, 0.61)); } }
  for (const q of [-B / 2 + 0.16, -0.14, 0.14, B / 2 - 0.16]) slab(g, f, u + q - 0.09, 14.8, u + q + 0.09, 16.3, 0, 0.1, 'tb'); for (const q of [-1.08, 1.08]) { archivolt(g, f, u + q, 16.3, 0.72, 0.2, 0.1, near ? 8 : 5, 16.3, near); slab(g, f, u + q - 0.7, 16.1, u + q + 0.7, 16.3, 0, 0.06, 'lr'); }
  for (let i = 0; i < 8; i++) { const q = u - B / 2 + (i + 0.5) * (B / 8); slab(g, f, q - 0.09, 18.85, q + 0.09, 19.55, 0, 0.26, near ? 't' : 'tb'); if (near) { archivolt(g, f, q + B / 16, 19.5, B / 16 - 0.09, 0.02, 0.27, 5); slab(g, f, q + B / 16 - 0.1, 20.2, q + B / 16 + 0.1, 20.4, 0.28, 0.33); } if (i % 2) { const v = 18.5, a = 0.14, at = (x: number, y: number) => f.p(x, y, 0.02); g.quad(at(q, v - a), at(q + a, v), at(q, v + a), at(q - a, v)); } }
  return g;
}
function brickWall(o: Out, f: Face, n: number, balcony: (i: number) => boolean, door = -1): void {
  const us = Array.from({ length: n }, (_, i) => (f.len * (i + 0.5)) / n), ops = us.flatMap((u, i) => brickOps(f, u, i === door)); us.forEach((u, i) => o.at[balcony(i) ? 'balcony' : 'brick'].push(place(f, u))); W.wall(o.g, o.hi, f, 0.1, TOP - 0.3, ops, { mat: BRICK });
}
/** Plinth, strings, frieze and crown round the whole wing. */
function bands(g: Geo, path: number[], hi: boolean): void {
  g.use(TERRA); sweep(g, path, false, [[0.16, 0], [0.16, 1.05], [0, 1.2]], 0.1, false); g.use(TERRA); sweep(g, path, false, hi ? [[0, 14.05], [0.12, 14.1], [0.12, 14.45], [0.24, 14.6], [0.24, 14.8], [0, 14.86]] : [[0, 14.1], [0.2, 14.4], [0, 14.86]], 0, false); if (hi) sweep(g, path, false, [[0, 17.85], [0.14, 17.95], [0.14, 18.1], [0, 18.15]], 0, false);
  g.use(TERRA); sweep(g, path, false, [[0, 19.5], [0.28, 19.56], [0.28, 20.9], [0.42, 21]], 0, false); g.use(LEAD); sweep(g, path, false, [[0.42, 21], [0.62, 21.04], [0.64, 21.24], [-0.5, 21.3]], 0, false);
}
export function westWing(o: Out): void {
  const { g, hi } = o, x0 = -127.6, x1 = -106, z0 = 52.6, z1 = 158, P = -130.5, Q = -133.8, Z = 172.6, projections: [number, number][] = [[65.5, 71.8], [97.7, 104], [129.9, 136.2]];
  // walked with the house on the left: from the south end of the walk to Bloor Street and round to the court
  const outline: number[] = [x1, z0, x0, z0]; let z = z0; for (const [a, b] of projections) { outline.push(x0, a, P, a, P, b, x0, b); z = b; } outline.push(x0, z1, Q, z1, Q, Z, x1 - 0.9, Z, x1 - 0.9, z1);
  const F = (i: number): Face => Face.from(outline[i * 2]!, outline[i * 2 + 1]!, outline[i * 2 + 2]!, outline[i * 2 + 3]!), n = outline.length / 2;
  for (let i = 0; i + 1 < n; i++) { const f = F(i); if (f.len < 4) { W.wall(g, hi, f, 0.1, TOP - 0.3, [], { mat: BRICK }); continue; } const k = Math.max(1, Math.round(f.len / B)); brickWall(o, f, k, (j) => (f.len < 7 ? true : i === 0 ? j > 0 && j < 4 : j % 3 === 1), i === 0 ? 2 : -1); }
  bands(g, outline, hi); const court = Face.from(x1, z1, x1, z0); W.wall(g, hi, court, 0.1, TOP - 0.3, hi ? each([4, 8.3, 12.6, 16.9, 21.2, 25.5, 29.8], (u) => [R(u, 1.6, 2, 4.6, { m: 1 }), A(u, 1.7, 8.3, 10.2, { m: 1 })]) : [], { mat: BRICK, plain: true });
  g.use(DECK); g.cap(outline.length ? [...outline, x1, z1] : [], TOP - 0.25); void z;
}

/** The galleries between the wings and the workshops behind them, 1980s: storeys set back like steps, panels of buff concrete, ribbons of dark glass. */
export function between(o: Out): void {
  const { g, hi } = o, block = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, rows: number[], sides: string): void => {
    const ring = ringRect(x0, z0, x1, z1); g.use(PRECAST); g.extrude(ring, y0, y1, { top: true, topMat: DECK }); if (!hi) return; g.use(PRECAST); sweep(g, ring, true, [[0, -0.5], [0.12, -0.45], [0.12, 0.06], [-0.4, 0.1]], y1, false); Face.ring(ring).forEach((f, i) => { if (!sides.includes('wsen'[i]!)) return; for (const v of rows) { g.use(GL.dark); sheet(g, f, rect(1.2, v, f.len - 1.2, v + 1.5), [], 0.03); g.use(L.frameDark); slab(g, f, 1.1, v - 0.1, f.len - 1.1, v, 0, 0.1); slab(g, f, 1.1, v + 1.5, f.len - 1.1, v + 1.6, 0, 0.1); for (let u = 1.2; u < f.len - 1; u += 3.05) slab(g, f, u - 0.04, v, u + 0.04, v + 1.5, 0.03, 0.09, 'tb'); } });
  };
  block(-106, 92.1, -54.8, 122.8, 0.1, 21, [], ''); block(-101.1, 122.8, -56.8, 172.4, 0.1, 25.4, [2, 6.2, 10.4, 14.6, 18.8], 's'); block(-97.7, 132.8, -60.1, 161.6, 25.4, 27.8, [], ''); block(-93.3, 132.8, -64.1, 161.6, 27.8, 29.8, [], ''); block(-106.9, 164.2, -101.1, 172.2, 0.1, 21, [], ''); if (hi) for (const [x, z, w, d, h] of [[-72, 141, 9, 5, 1.7], [-84, 152, 5, 8, 2.1], [-88, 138, 3, 3, 1.4]] as const) { g.use(L.panelGrey); g.box(x, 29.8 + h / 2, z, w, h, d); } if (hi) for (const [x, z, w, d, h, y] of [[-98, 116, 6, 4, 1.5, 21], [-66, 118, 7, 3.2, 1.6, 21], [-62, 128, 4, 3, 1.4, 25.4], [-112, 80, 3, 14, 1.1, 20.95], [-116, 118, 3, 16, 1.1, 20.95], [-116, 146, 3, 9, 1.1, 20.95]] as const) { g.use(L.panelGrey); g.box(x, y + h / 2, z, w, h, d); }
  block(-56.8, 164.2, -50.2, 172, 0.1, 17, [3, 7.4, 11.8], 's');
}
export { STEP };
