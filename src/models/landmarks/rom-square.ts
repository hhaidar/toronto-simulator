/**
 * The square between the Crystal and Bloor Street, after photographs of 2021: a wedge of dark slabs that runs up to the doors, two benches of polished black
 * stone, the dark red stele with the name of the giver, a low rail along the leaning wall, planting beds with raised walls, thin black lamp posts.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Face, beam, inset, slab, text } from './kit.ts';
import { fill, plate } from './facet.ts';
import { GL, L } from './mats.ts';
import { DARK, FACE } from './rom-crystal.ts';
import { ROM_PLANTERS, RIM, WALL, EARTH, shrunk } from './rom-plan.ts';

const SLATE = defineMaterial('lm.rom.dark-slabs', { color: [0.31, 0.315, 0.325], rough: 0.85, tex: 'concrete' }), POLISHED = defineMaterial('lm.rom.polished', { color: [0.05, 0.052, 0.056], rough: 0.06, coat: 1 });
const WINE = defineMaterial('lm.rom.wine', { color: [0.3, 0.03, 0.042], rough: 0.25, coat: 0.7 }), CAST = defineMaterial('lm.rom.cast', { color: [0.6, 0.585, 0.555], rough: 0.88, tex: 'concrete_wall' }), EARTHEN = defineMaterial('lm.rom.earth', { color: [0.14, 0.1, 0.07], rough: 1, tex: 'soil' });
const HEAD = defineMaterial('lm.rom.spot', { color: [0.9, 0.88, 0.8], rough: 0.4, emissive: [1, 0.84, 0.6], emit: 7, channel: Emit.Night });
const G = 0.15;
/** A solid between a loop at the foot and one at the top, corners in the same order, counter-clockwise from above. */
function hexa(g: Geo, low: V3[], top: V3[]): void { low.forEach((a, i) => { const j = (i + 1) % low.length; g.quad(a, low[j]!, top[j]!, top[i]!); }); for (let i = 1; i + 1 < top.length; i++) g.face3(top[0]!, top[i]!, top[i + 1]!); }
/** Bench: from one end to the other, foot and seat of different width, one end sharper than the other. */
function bench(g: Geo, a: V2, b: V2, w: number, h0: number, h1: number, lean: number): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, P = (t: number, s: number, y: number): V3 => [a[0] + ux * t - uz * s, G + y, a[1] + uz * t + ux * s];
  g.use(POLISHED); hexa(g, [P(0.25, w / 2 - 0.16, 0), P(l - lean, w / 2 - 0.16, 0), P(l - lean, -w / 2 + 0.12, 0), P(0.25, -w / 2 + 0.12, 0)], [P(0, w / 2, h0), P(l, w / 2 - 0.1, h1), P(l - 0.2, -w / 2, h1), P(0.1, -w / 2, h0)]);
}

/** Lamp posts in the beds: x, z. */
const POSTS: V2[] = [[-90.4, 24.2], [-93.2, 25.6], [-103.2, 21.4], [-112.6, 26.4]];
export function square(g: Geo, fine: Geo, hi: boolean): void {
  g.use(SLATE); const w: V2[] = [[-70.05, 40.3], [-55.5, 21.3], [-67.2, 23.1], [-73.9, 30.5]]; { const y = G + 0.008, n = g.vertexCount; for (const [x, z] of w) g.v([x, y, z], [0, 1, 0], x, z); const s = (w[1]![0] - w[0]![0]) * (w[2]![1] - w[0]![1]) - (w[1]![1] - w[0]![1]) * (w[2]![0] - w[0]![0]); for (const [i, j] of [[1, 2], [2, 3]] as const) if (s < 0) g.tri(n, n + i, n + j); else g.tri(n, n + j, n + i); }
  // beds
  for (const r of ROM_PLANTERS) { const n = r.length / 2, o = Array.from({ length: n }, (_, i): V2 => [r[i * 2]!, r[i * 2 + 1]!]), q = shrunk(r, RIM); g.use(CAST); o.forEach((a, i) => { const j = (i + 1) % n, b = o[j]!, c = q[j]!, d = q[i]!, t = WALL; g.quad([a[0], G - 0.05, a[1]], [b[0], G - 0.05, b[1]], [b[0], t, b[1]], [a[0], t, a[1]]); g.quad([a[0], t, a[1]], [b[0], t, b[1]], [c[0], t, c[1]], [d[0], t, d[1]]); g.quad([c[0], EARTH - 0.05, c[1]], [d[0], EARTH - 0.05, d[1]], [d[0], t, d[1]], [c[0], t, c[1]]); }); g.use(EARTHEN); g.cap(q.flat(), EARTH, true); }
  g.use(CAST); g.box(-124.4, G + 0.55, 27, 0.36, 1.2, 14); if (!hi) return;
  bench(g, [-67.4, 27], [-67.6, 23.1], 0.95, 0.72, 0.78, 0.1); bench(g, [-71.9, 28.1], [-78.2, 27.3], 0.8, 0.5, 0.86, 1.3);
  // the stele: a leaning blade, its top cut off at a slant
  g.use(CAST); g.box(-68.72, G + 0.03, 28.25, 1.35, 0.1, 0.62); const st = new Face([-69.05, 0, 27.72], 0.42, 0.9075, 1.18), B = (u: number, v: number, d: number): V3 => st.p(u, v, d); g.use(WINE); hexa(g, [B(0, 0.22, 0), B(1.18, 0.22, 0), B(1.18, 0.22, -0.34), B(0, 0.22, -0.34)], [B(-0.05, 2.75, -0.02), B(1.12, 4, -0.1), B(1.12, 4, -0.2), B(-0.05, 2.75, -0.2)]);
  const sf = new Face(B(0, 0, 0.012), st.nz, -st.nx, 1.18); fine.use(L.letterWhite); text(fine, sf, 'Crystal', 0.12, 1.75, 0.09, { d: 0.02 }); text(fine, sf, 'Michael', 0.12, 2.05, 0.09, { d: 0.02 }); text(fine, sf, 'Lee-Chin', 0.12, 1.9, 0.09, { d: 0.02 });
  // black board with the hours, ash bins by the doors
  g.use(DARK.black); g.box(-84.1, G + 1.15, 21.3, 0.24, 2.3, 0.9); fine.use(L.letterWhite); const bo = new Face([-83.98, G, 21.75], 0, -1, 0.9); text(fine, bo, 'ROM', 0.12, 1.85, 0.17, { d: 0.006 }); for (let i = 0; i < 5; i++) slab(fine, bo, 0.12, 1.55 - i * 0.12, 0.12 + 0.62 - (i % 3) * 0.13, 1.58 - i * 0.12, 0.002, 0.005);
  g.use(L.alu); for (const [x, z] of [[-68.6, 39.1], [-70.4, 29.6]] as const) g.lathe(x, z, [[0.17, G], [0.17, G + 0.86], [0.13, G + 0.9], [0, G + 0.9]], 12);
  // rail along the foot of the leaning front, on slanting posts: people sit on it
  { const f = FACE.EN, u0 = -9.4, u1 = 11.4, foot = (u: number, out: number, y: number): V3 => { const v = (G - f.o[1]) / f.V[1], p = f.p(u, v), k = Math.hypot(f.n[0], f.n[2]); return [p[0] + (f.n[0] / k) * out, y, p[2] + (f.n[2] / k) * out]; }; g.use(DARK.frame); beam(g, foot(u0, 1.1, 0.62), foot(u1, 1.1, 0.62), 0.1, 0.05); for (let u = u0 + 0.7; u < u1; u += 2.62) beam(g, foot(u, 1.1, 0.6), foot(u - 0.22, 0.86, G - 0.02), 0.045, 0.045); }
  for (const [i, [x, z]] of POSTS.entries()) { const h = 4.7 + (i % 3) * 0.55; g.use(DARK.frame); g.box(x, h / 2 + 0.2, z, 0.11, h, 0.11); fine.box(x, h - 0.1, z + 0.14, 0.2, 0.26, 0.2); fine.use(HEAD); for (const k of [0, 0.5]) { const y = h - 0.24 - k; fine.box(x, y, z + 0.13, 0.13, 0.2, 0.13); } }
  // the little door of the shop, a black box that leans in the glass of the western prism
  const f = FACE.W, D: V2[] = [[-3.75, -34.02], [-0.3, -34.02], [-1.37, -31.05], [-4.7, -31.05]], inn = inset(D, 0.3); inn[0]![1] = inn[1]![1] = -34.02; g.use(DARK.frame); for (const l of [[D[0]!, inn[0]!, inn[3]!, D[3]!], [inn[1]!, D[1]!, D[2]!, inn[2]!], [D[3]!, inn[3]!, inn[2]!, D[2]!]]) plate(g, f, l, -0.1, 0.46); g.use(DARK.black); inn.forEach((a, i) => { if (!i) return; const b = inn[(i + 1) % 4]!; g.quad(f.p(...a, 0.46), f.p(...b, 0.46), f.p(...b, 0.02), f.p(...a, 0.02)); }); fill(g, f, inn, 0.02); g.use(GL.dim); fill(g, f, inset(inn, 0.12), 0.05); g.use(L.alu); beam(g, f.p(-1.75, -33.2, 0.12), f.p(-2.2, -32.1, 0.12), 0.035, 0.035);
}
/** What people walk round: beds, benches, stele, board, wall. */
export const OBSTACLES: number[][] = [...ROM_PLANTERS, [-124.6, 20, -124.6, 34, -124.2, 34, -124.2, 20]];
export const THINGS: [number, number, number][] = [[-67.45, 26.2, 0.6], [-67.5, 24.8, 0.6], [-67.55, 23.4, 0.6], [-72.9, 28, 0.5], [-74.6, 27.8, 0.5], [-76.3, 27.6, 0.5], [-77.4, 27.4, 0.4], [-68.7, 28.25, 0.7], [-84.1, 21.3, 0.45], [-68.6, 39.1, 0.2], [-70.4, 29.6, 0.2]];
