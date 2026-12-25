/**
 * Kerr Hall, 1958-63: four wings of brown brick round the Quad, dark granite at the foot, steel windows in frames of buff stone. On Gould Street a middle
 * part all of buff stone with small reliefs between its windows, a green copper roof and a clock turret; on both sides of it an arch leads to the Quad.
 * Walls and heights after the City's 3D massing model, the rest after photographs (docs/credits/landmarks.md). Four landmarks, one a wing.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { beam, boss, circle, clean, type Face, hands, hip, lookFrom, rect, reveal, ringRect, sheet, skirt, slab, sweep, text } from './kit.ts';
import { hall } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import { leaves, site } from './tmu-kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = 504.5, OZ = -1213, { P, F, R } = site(OX, OZ);
const BRICK = defineMaterial('lm.kerr.brick', { color: [0.405, 0.325, 0.262], rough: 0.92, tex: 'brick_buff' }), STONE = defineMaterial('lm.kerr.stone', { color: [0.69, 0.635, 0.53], rough: 0.88, tex: 'limestone' }), PANEL = defineMaterial('lm.kerr.panel', { color: [0.57, 0.55, 0.49], rough: 0.9, tex: 'limestone' });
const GRANITE = defineMaterial('lm.kerr.granite', { color: [0.225, 0.165, 0.15], rough: 0.5, tex: 'granite' }), COPPER = defineMaterial('lm.kerr.copper', { color: [0.42, 0.63, 0.53], rough: 0.7, tex: 'copper_patina' }), TURRET = defineMaterial('lm.kerr.turret', { color: [0.19, 0.33, 0.28], rough: 0.65, tex: 'copper_patina' }), SOFFIT = defineMaterial('lm.kerr.soffit', { color: [0.72, 0.71, 0.67], rough: 0.85, tex: 'plaster' });
const DIAL = defineMaterial('lm.kerr.dial', { color: [0.86, 0.86, 0.8], rough: 0.5, emissive: [1, 0.95, 0.82], emit: 0.8, channel: Emit.Night }), LAMPS = defineMaterial('lm.kerr.lamp', { color: [0.85, 0.85, 0.8], rough: 0.4, noSnow: true, emissive: [1, 0.94, 0.82], emit: 5, channel: Emit.Night }), PAVING = defineMaterial('lm.kerr.paving', { color: [0.36, 0.2, 0.17], rough: 0.85, tex: 'pavers_brick' });
const TEAL = defineMaterial('lm.kerr.teal', { color: [0.045, 0.3, 0.27], rough: 0.12, coat: 0.6 }), MASTR = defineMaterial('lm.kerr.mastRed', { color: [0.55, 0.07, 0.05], rough: 0.55 }), MASTW = defineMaterial('lm.kerr.mastWhite', { color: [0.78, 0.77, 0.75], rough: 0.55 });
type Side = 'S' | 'E' | 'N' | 'W' | 'a' | 'b' | 'c' | 'd' | 'e' | 'n' | 'o';
/** Top of the granite, sill of each storey, size of a window. */
const FOOT = 2.7, SILL = [3.75, 7.9, 12.05] as const, W = 2, H = 2.4;

/** Small pictures cut into the panels: book, torch, ship, set square, retort, wheel, tower. */
const SIGNS: readonly V2[][][] = [
  [[[-0.42, -0.25], [-0.03, -0.32], [-0.03, 0.22], [-0.42, 0.3]], [[0.03, -0.32], [0.42, -0.25], [0.42, 0.3], [0.03, 0.22]]], [[[-0.07, -0.45], [0.07, -0.45], [0.16, 0.05], [-0.16, 0.05]], [[-0.17, 0.09], [0.17, 0.09], [0.1, 0.3], [0, 0.48], [-0.12, 0.28]]],
  [[[-0.36, -0.36], [0.3, -0.36], [0.45, -0.18], [-0.45, -0.18]], [[-0.04, -0.13], [-0.04, 0.45], [-0.4, -0.13]], [[0.03, -0.13], [0.36, -0.13], [0.03, 0.36]]], [[[-0.4, -0.38], [0.4, -0.38], [0.4, -0.3], [-0.4, -0.3]], [[-0.34, -0.25], [0.32, -0.25], [-0.34, 0.42]]],
  [[[-0.32, -0.4], [0.32, -0.4], [0.09, 0.06], [-0.09, 0.06]], [[-0.07, 0.09], [0.07, 0.09], [0.07, 0.42], [-0.07, 0.42]]], [circle(0, 0, 0.34, 10), [[-0.05, 0.37], [0.05, 0.37], [0.05, 0.47], [-0.05, 0.47]], [[-0.05, -0.47], [0.05, -0.47], [0.05, -0.37], [-0.05, -0.37]]], [[[-0.24, -0.44], [0.24, -0.44], [0.15, 0.2], [-0.15, 0.2]], [[-0.2, 0.23], [0.2, 0.23], [0, 0.48]]],
];

interface Wall { /** middle of each window */ at: readonly number[]; side: Side; top: number; skin?: number; /** windows of the two lower storeys share one frame with a panel between them */ tall?: (i: number) => boolean; /** from u to u stands an entrance instead of foot and lowest windows */ door?: readonly [number, number]; signs?: boolean }
/** A piece of wall from the ground to the parapet with its rows of windows. */
function side(g: Geo, hi: boolean, f: Face, o: Wall): void {
  const w = W, skin = o.skin ?? BRICK, holes: V2[][] = [], base: V2[][] = [], skip = (u: number): boolean => !!o.door && u + w / 2 > o.door[0] - 0.3 && u - w / 2 < o.door[1] + 0.3;
  for (const [i, m] of o.at.entries()) {
    const u0 = m - w / 2, u1 = m + w / 2, both = !!o.tall?.(i) && !skip(m), frame = o.skin === STONE ? PANEL : STONE; if (!skip(m)) base.push(rect(m - 0.75, 1.05, m + 0.75, 2.25));
    for (const j of [0, 1, 2] as const) {
      if (j === 0 && skip(m)) continue; const v0 = SILL[j], v1 = v0 + H, loop = rect(u0, v0, u1, v1);
      if (!hi) { g.use(litGlass(Math.abs(Math.sin(m * 12.7 + j * 5.1 + f.o[0])))); sheet(g, f, loop, [], 0.03); continue; }
      g.use(hall(`kerr${o.side}${j}`)); sheet(g, f, loop, [], -0.17, [-u0, -v0]); holes.push(loop);
      if (both && j === 1) continue; const upper = rect(u0, SILL[1], u1, SILL[1] + H);
      if (both && j === 0) {
        g.use(frame); boss(g, f, rect(u0 - 0.17, v0 - 0.2, u1 + 0.17, SILL[1] + H + 0.17), 0, 0.035, [loop, upper]); for (const q of [loop, upper]) reveal(g, f, q, 0, -0.17);
        g.use(PANEL); slab(g, f, u0 + 0.05, v1 + 0.12, u1 - 0.05, SILL[1] - 0.12, 0.035, 0.045); if (o.signs) { g.use(STONE); for (const q of SIGNS[i % SIGNS.length]!) boss(g, f, q.map(([a, b]): V2 => [m + a * 0.95, (v1 + SILL[1]) / 2 + b * 1.05]), 0.045, 0.08); }
      } else if (o.skin === STONE) { g.use(frame); reveal(g, f, loop, 0, -0.17); slab(g, f, u0 - 0.12, v0 - 0.14, u1 + 0.12, v0 - 0.002, 0, 0.09); }
      else { g.use(frame); boss(g, f, rect(u0 - 0.15, v0 - 0.18, u1 + 0.15, v1 + 0.15), 0, 0.035, [loop]); reveal(g, f, loop, 0, -0.17); }
    }
  }
  g.use(skin); sheet(g, f, rect(0, FOOT, f.len, o.top), o.door ? [...holes, rect(o.door[0], FOOT + 0.001, o.door[1], 5.4)] : holes);
  const e = hi ? 0.06 : 0.04; for (const [a, b] of o.door ? [[-e, o.door[0]], [o.door[1], f.len + e]] as const : [[-e, f.len + e]] as const) {
    const cut = base.filter((q) => q[0]![0] > a && q[1]![0] < b); g.use(GRANITE); if (!hi) { sheet(g, f, rect(a, 0.05, b, FOOT), [], 0.04); continue; }
    sheet(g, f, rect(a, 0.05, b, FOOT), cut, 0.06); for (const q of cut) reveal(g, f, q, 0.06, -0.12); g.quad(f.p(a, FOOT, 0.06), f.p(b, FOOT, 0.06), f.p(b, FOOT, 0), f.p(a, FOOT, 0)); for (const q of cut) { g.use(Math.sin(q[0]![0] * 9.1 + f.o[2]) > 0.35 ? GL.dim : GL.dark); sheet(g, f, q, [], -0.12); }
  }
}
/** A blank piece of wall round a corner. */
function blank(g: Geo, hi: boolean, f: Face, top: number, mat: number, from = FOOT): void { g.use(mat); sheet(g, f, rect(0, from, f.len, top)); if (from > FOOT) return; const e = hi ? 0.06 : 0.04; g.use(GRANITE); sheet(g, f, rect(-e, 0.05, f.len + e, FOOT), [], e); if (hi) g.quad(f.p(-e, FOOT, e), f.p(f.len + e, FOOT, e), f.p(f.len, FOOT, 0), f.p(0, FOOT, 0)); }
/** Evenly spaced windows from u0 to u1, about 3.95 m apart. */
const spread = (u0: number, u1: number, step = 3.95): number[] => { const n = Math.max(1, Math.round((u1 - u0) / step)); return Array.from({ length: n }, (_, i) => u0 + ((i + 0.5) * (u1 - u0)) / n); };
/** Stone on top of the walls along a path walked with the building on the left. */
const coping = (g: Geo, path: number[], top: number, closed = false): void => { g.use(PANEL); sweep(g, path, closed, [[0, top - 0.32], [0.07, top - 0.32], [0.07, top], [-0.4, top], [-0.4, top - 0.45]], 0, true); };
/** Doors in a surround of stone. */
function entrance(g: Geo, hi: boolean, f: Face, u0: number, u1: number, name?: string): void {
  g.use(STONE); if (!hi) { sheet(g, f, rect(u0, 0.05, u1, 5.4), [], 0.06); g.use(GL.lobby); sheet(g, f, rect(u0 + 0.9, 0.2, u1 - 0.9, 3.25), [], 0.1); return; }
  const hole = rect(u0 + 0.9, 0.05, u1 - 0.9, 3.25); boss(g, f, rect(u0, 0.05, u1, 5.4), -0.02, 0.14, [hole]); reveal(g, f, hole, -0.02, -0.55); slab(g, f, u0 + 0.5, 3.6, u1 - 0.5, 4.9, 0.14, 0.2);
  g.use(GL.lobby); sheet(g, f, rect(u0 + 0.9, 0.15, u1 - 0.9, 3.25), [], -0.55); leaves(g, f.sub(0, f.len, 0.16, -0.54), u0 + 0.9, u1 - 0.9, 2.35, Math.round((u1 - u0 - 1.8) / 1.05), L.frameWhite, L.alu); g.use(L.frameWhite); slab(g, f, u0 + 0.9, 2.52, u1 - 0.9, 2.62, -0.54, -0.47, 'lr');
  if (name) text(g, f, name, (u0 + u1) / 2, 4.08, 0.34, { weight: 0.12, face: L.frameDark, side: L.frameDark, depth: 0.02, d: 0.2, center: true });
}
/** Box on the roof. */
const house = (g: Geo, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, mat = BRICK): void => { const r = R(x0, z0, x0, z1, x1, z1, x1, z0); g.use(mat); g.extrude(r, y0, y1, { top: false, bottom: false }); g.use(M.concrete); g.cap(r, y1); };

/** Upper edge of a flat arch from right to left. */
const crown = (u0: number, u1: number, spring: number, rise: number, n: number): V2[] => { const w = (u1 - u0) / 2, r = (w * w + rise * rise) / (2 * rise), a = Math.asin(w / r); return Array.from({ length: n + 1 }, (_, i): V2 => { const t = a - (2 * a * i) / n; return [(u0 + u1) / 2 + Math.sin(t) * r, spring + rise - r + Math.cos(t) * r]; }); };
/** One of the two links with the way to the Quad below: x0..x1, open from Gould Street to the lawn. */
function link(g: Geo, hi: boolean, x0: number, x1: number): void {
  const s = F(x0, -1135.25, x1, -1135.25), n = F(x1, -1149.2, x0, -1149.2), len = x1 - x0, under = 4.95, top = 16.2, a0 = 3.4, a1 = len - 3.4, c = len / 2;
  for (const f of [s, n]) {
    const top_ = crown(a0, a1, 3, 1.35, hi ? 10 : 4), open: V2[][] = [[[a0, 0.05], [a1, 0.05], ...top_], rect(0.75, 0.05, 2.35, 2.55), rect(len - 2.35, 0.05, len - 0.75, 2.55)], holes = [-3.6, 0, 3.6].flatMap((m) => ([1, 2] as const).map((j) => ({ j, q: rect(c + m - 0.85, SILL[j], c + m + 0.85, SILL[j] + H) })));
    if (!hi) { g.use(BRICK); sheet(g, f, rect(0, 0.05, len, top), open); for (const { q } of holes) { g.use(litGlass(Math.abs(Math.sin(q[0]![0] * 7 + q[0]![1])))); sheet(g, f, q, [], 0.03); } continue; }
    // granite up to 2.7 m left and right of the arch, brick above, granite round the arch
    g.use(GRANITE); for (const [a, b, q] of [[0, a0, open[1]!], [a1, len, open[2]!]] as const) { sheet(g, f, rect(a, 0.05, b, FOOT), [q], 0.06); g.quad(f.p(a, FOOT, 0.06), f.p(b, FOOT, 0.06), f.p(b, FOOT, 0), f.p(a, FOOT, 0)); }
    g.use(BRICK); sheet(g, f, [[0, FOOT], [a0, FOOT], ...[...top_].reverse(), [a1, FOOT], [len, FOOT], [len, top], [0, top]], holes.map((h) => h.q)); g.use(GRANITE); for (const q of open) reveal(g, f, q, 0.06, -0.7, true);
    const inner: V2[] = [[a1, FOOT + 0.002], ...top_, [a0, FOOT + 0.002]], outer: V2[] = [[a1 + 0.55, FOOT + 0.002], ...crown(a0 - 0.55, a1 + 0.55, 3.1, 1.75, 10), [a0 - 0.55, FOOT + 0.002]];
    for (let i = 0; i + 1 < inner.length; i++) { const a = inner[i]!, b = inner[i + 1]!, d = outer[i + 1]!, e = outer[i]!; g.quad(f.p(a[0], a[1], 0.066), f.p(e[0], e[1], 0.066), f.p(d[0], d[1], 0.066), f.p(b[0], b[1], 0.066)); g.quad(f.p(e[0], e[1], 0.066), f.p(e[0], e[1], 0), f.p(d[0], d[1], 0), f.p(d[0], d[1], 0.066)); }
    for (const { j, q } of holes) { const [a, b] = q[0]!; g.use(STONE); boss(g, f, rect(a - 0.14, b - 0.17, a + 1.84, b + H + 0.14), 0, 0.035, [q]); reveal(g, f, q, 0, -0.17); g.use(hall(`kerr${f === s ? 'S' : 'b'}${j}`)); sheet(g, f, q, [], -0.17, [-a, -b]); }
    g.use(SOFFIT); sheet(g, f.back(-0.7), rect(0, 0.05, len, under), open.map((q) => q.map(([u, v]): V2 => [len - u, v])));
  }
  const roof = R(x0, -1149.2, x0, -1135.25, x1, -1135.25, x1, -1149.2); g.use(SOFFIT); g.cap(R(x0, -1148.5, x0, -1135.95, x1, -1135.95, x1, -1148.5), under, false); g.use(GRANITE); for (const f of [F(x0, -1135.25, x0, -1149.2), F(x1, -1149.2, x1, -1135.25)]) sheet(g, f, rect(0, 0.05, 13.95, under)); g.use(M.concrete); g.cap(roof, top - 0.45); if (!hi) return;
  g.use(PAVING); g.cap(roof, 0.165); const f = F(x0, -1135.25, x0, -1149.2); g.use(GL.lobby); sheet(g, f, rect(5, 0.2, 8.6, 2.6), [], 0.02); leaves(g, f.sub(0, f.len, 0.17, 0.03), 5, 8.6, 2.3, 4, L.frameWhite, L.alu);
  g.use(LAMPS); for (const z of [-1145.6, -1138.8]) for (const x of [x0 + 3.4, (x0 + x1) / 2, x1 - 3.4]) g.cap(R(x - 0.6, z - 0.15, x - 0.6, z + 0.15, x + 0.6, z + 0.15, x + 0.6, z - 0.15), under - 0.02, false);
  coping(g, R(x0, -1135.25, x1, -1135.25), top); coping(g, R(x1, -1149.2, x0, -1149.2), top);
}

const TX = 504.5, TZ = -1142.2, TR = 1.12, faces = (): Face[] => [F(TX - TR, TZ + TR, TX + TR, TZ + TR), F(TX + TR, TZ + TR, TX + TR, TZ - TR), F(TX + TR, TZ - TR, TX - TR, TZ - TR), F(TX - TR, TZ - TR, TX - TR, TZ + TR)];
/** Clock turret in the middle of the copper roof: flared foot, louvres, four faces, hollow spire with a ball. */
function turret(g: Geo, hi: boolean): void {
  const sq = (r: number): number[] => R(TX - r, TZ - r, TX - r, TZ + r, TX + r, TZ + r, TX + r, TZ - r), Y = 26.38; g.use(TURRET);
  for (const [a, ya, b, yb] of [[1.75, 21.5, 1.5, 22.6], [1.5, 22.6, 1.18, 23.3], [1.18, 23.3, TR, 23.3], [TR, 23.3, TR, 27.5], [TR, 27.5, 1.4, 27.75], [1.4, 27.75, 1.4, 27.95], [1.4, 27.95, 0.95, 28.5], [0.95, 28.5, 0.55, 29.3], [0.55, 29.3, 0.25, 30.5], [0.25, 30.5, 0.09, 31.4]] as const) skirt(g, sq(a), ya, sq(b), yb);
  if (!hi) { g.use(DIAL); for (const f of faces()) sheet(g, f, circle(TR, Y, 0.64, 8), [], 0.03); return; }
  g.lathe(TX - OX, TZ - OZ, [[0.09, 31.35], [0.2, 31.5], [0.21, 31.66], [0.1, 31.8], [0.04, 31.95], [0.02, 32.6]], 8);
  for (const f of faces()) {
    g.use(COPPER); slab(g, f, 0.16, 23.45, 0.34, 27.4, 0, 0.08, 'tb'); slab(g, f, 1.9, 23.45, 2.08, 27.4, 0, 0.08, 'tb'); slab(g, f, 0.34, 25.25, 1.9, 25.42, 0, 0.045, 'lr'); g.use(L.frameDark); sheet(g, f, rect(0.34, 23.5, 1.9, 25.25), [], 0.01); g.use(TURRET); for (let i = 0; i < 9; i++) { const v = 23.56 + i * 0.185; g.quad(f.p(0.34, v, 0.07), f.p(1.9, v, 0.07), f.p(1.9, v + 0.13, 0.016), f.p(0.34, v + 0.13, 0.016)); }
    boss(g, f, circle(TR, Y, 0.72, 20), 0, 0.055); g.use(DIAL); sheet(g, f, circle(TR, Y, 0.64, 20), [], 0.062); g.use(M.paintBlack); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = i % 3 ? 0.014 : 0.026, p = (r: number, k: number) => f.p(TR + c * r - s * k, Y + s * r + c * k, 0.068); g.quad(p(0.5, -q), p(0.6, -q), p(0.6, q), p(0.5, q)); }
    const arm = (len: number, w: number, d: number): void => { const p = (u: number, v: number) => f.p(TR + u, Y + v, d); g.quad(p(-w, -0.1), p(w, -0.1), p(w * 0.6, len), p(-w * 0.6, len)); }; hands(g, f, TR, Y, () => arm(0.34, 0.035, 0.076), () => arm(0.54, 0.024, 0.084));
  }
}

const third = (i: number): boolean => i % 3 !== 1, every = (): boolean => true;
function south(hi: boolean): Geo {
  const g = new Geo(), T = 17.1, X0 = 476.5, X1 = 489.6, X2 = 519.35, X3 = 532.45, blind = (x: number, z0: number, z1: number, m: number): void => blank(g, hi, F(x, z0, x, z1), T, m);
  // Gould Street
  side(g, hi, F(424.7, -1133.3, X0, -1133.3), { side: 'S', top: T, at: spread(1.2, 50.8), tall: third }); side(g, hi, F(X3, -1132.6, 585, -1132.6), { side: 'S', top: T, at: spread(1, 51.3), tall: third }); side(g, hi, F(X1, -1132.7, X2, -1132.7), { side: 'S', top: T, skin: STONE, at: spread(0.9, 28.85, 4), tall: every, signs: true });
  blind(X1, -1135.25, -1132.7, STONE); blind(X3, -1135.25, -1132.6, BRICK); blind(X0, -1133.3, -1135.25, BRICK); blind(X2, -1132.7, -1135.25, STONE); link(g, hi, X0, X1); link(g, hi, X2, X3);
  // ends at Mandela Walk and at Church Street
  side(g, hi, F(423.15, -1157, 423.15, -1133.3), { side: 'W', top: T, at: spread(0.6, 23.2), tall: third }); blank(g, hi, F(423.15, -1133.3, 424.7, -1133.3), T, BRICK); side(g, hi, F(585, -1132.6, 585.05, -1156.7), { side: 'E', top: T, at: spread(0.6, 23.5), tall: third });
  // towards the Quad
  const qe = F(561.6, -1156.7, X3, -1156.7), qw = F(X0, -1156.9, 447.3, -1156.9); side(g, hi, qe, { side: 'a', top: T, at: spread(1, 28.4), tall: third, door: [12.2, 17] }); entrance(g, hi, qe, 12.2, 17); side(g, hi, qw, { side: 'c', top: T, at: spread(0.8, 28.4), tall: third, door: [12.2, 17] }); entrance(g, hi, qw, 12.2, 17);
  side(g, hi, F(X2, -1151.8, X1, -1151.8), { side: 'b', top: T, skin: STONE, at: spread(0.9, 28.85, 4), tall: every, signs: true }); blind(X3, -1156.7, -1149.2, BRICK); blind(X1, -1151.8, -1149.2, STONE); blind(X2, -1149.2, -1151.8, STONE); blind(X0, -1149.2, -1156.9, BRICK);
  // walls over the lower links, roofs
  for (const [x, m] of [[X0, BRICK], [X2, STONE]] as const) blank(g, hi, F(x, -1135.25, x, -1149.2), T, m, 15.7); for (const [x, m] of [[X1, STONE], [X3, BRICK]] as const) blank(g, hi, F(x, -1149.2, x, -1135.25), T, m, 15.7);
  g.use(M.concrete); g.cap(R(423.15, -1157, 423.15, -1133.3, X0, -1133.3, X0, -1156.9), T - 0.45); g.cap(R(X3, -1156.7, X3, -1132.6, 585, -1132.6, 585.05, -1156.7), T - 0.45); house(g, 449.6, -1149, 463.6, -1140.2, T - 0.5, 21.8);
  if (hi) {
    house(g, 545, -1150, 552, -1141, T - 0.5, 19.4, L.panelGrey); house(g, 566, -1147, 571, -1142, T - 0.5, 18.8, L.panelGrey); coping(g, R(423.15, -1157, 423.15, -1133.3, X0, -1133.3, X0, -1156.9, 447.3, -1156.9), T); coping(g, R(561.6, -1156.7, X3, -1156.7, X3, -1132.6, 585, -1132.6, 585.05, -1156.7), T); coping(g, R(X1, -1151.8, X1, -1132.7, X2, -1132.7, X2, -1151.8), T, true);
    g.use(PANEL); for (const x of [X1 + 0.5, X2 - 0.5]) for (const z of [-1133.2, -1151.3]) g.lathe(x - OX, z - OZ, [[0.36, T - 0.02], [0.36, T + 0.55], [0.31, T + 0.72], [0.18, T + 0.85], [0, T + 0.9]], 12);
  }
  // copper roof with its standing seams
  const x0 = X1 + 0.4 - OX, x1 = X2 - 0.4 - OX, z0 = -1151.4 - OZ, z1 = -1133.1 - OZ, y = T - 0.45, h = 22.6 - y, k = (z1 - z0) / 2; g.use(COPPER); hip(g, x0, z0, x1, z1, y, h);
  if (hi) {
    const n = Math.round((x1 - x0) / 0.62), m = Math.round((z1 - z0) / 0.62), seam = (x: number, z: number, dx: number, dz: number, t: number): void => { if (t > 0.05) beam(g, [x, y + 0.02, z], [x + dx * k * t, y + 0.02 + h * t, z + dz * k * t], 0.035, 0.07, [0, 1, 0], false); };
    for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n, t = Math.min(1, (x - x0) / k, (x1 - x) / k); seam(x, z0, 0, 1, t); seam(x, z1, 0, -1, t); } for (let i = 1; i < m; i++) { const z = z0 + ((z1 - z0) * i) / m, t = Math.min((z - z0) / k, (z1 - z) / k); seam(x0, z, 1, 0, t); seam(x1, z, -1, 0, t); } beam(g, [x0 + k, y + h, z0 + k], [x1 - k, y + h, z0 + k], 0.22, 0.16);
  }
  turret(g, hi); return clean(g);
}
function west(hi: boolean): Geo {
  const g = new Geo(), T = 17.1, N = 15.2, mandela = F(423.2, -1216, 423.15, -1157), quad = F(454.9, -1186.4, 454.95, -1216);
  side(g, hi, mandela, { side: 'W', top: T, at: spread(0.6, 58.4), tall: third, door: [26, 31.6] }); entrance(g, hi, mandela, 26, 31.6, 'KERR HALL WEST'); side(g, hi, F(423.4, -1294, 423.2, -1216), { side: 'W', top: N, at: spread(0.8, 77.4), tall: third }); side(g, hi, F(467.1, -1294, 423.4, -1294), { side: 'N', top: N, at: spread(0.4, 42.9), tall: third });
  side(g, hi, F(447.3, -1157, 447.35, -1186.4), { side: 'd', top: T, at: spread(1.2, 28.6), tall: third }); blank(g, hi, F(447.35, -1186.4, 454.9, -1186.4), T, BRICK); side(g, hi, quad, { side: 'e', top: T, at: spread(0.8, 28.8), tall: third, door: [12.4, 17.2] }); entrance(g, hi, quad, 12.4, 17.2);
  side(g, hi, F(454.95, -1216, 455, -1262.1), { side: 'e', top: N, at: spread(0.8, 45.2), tall: third }); side(g, hi, F(455, -1262.1, 467.1, -1262.1), { side: 'n', top: N, at: spread(0.8, 11.4), tall: third }); blank(g, hi, F(467.1, -1262.1, 467.1, -1269.7), N, BRICK); blank(g, hi, F(454.95, -1216, 423.2, -1216), T, BRICK, N - 0.5);
  g.use(M.concrete); g.cap(R(423.2, -1216, 423.15, -1157, 447.3, -1157, 447.35, -1186.4, 454.9, -1186.4, 454.95, -1216), T - 0.45); g.cap(R(423.4, -1294, 423.2, -1216, 454.95, -1216, 455, -1262.1, 467.1, -1262.1, 467.1, -1294), N - 0.45); house(g, 436.1, -1246.9, 449.1, -1226.1, N - 0.5, 21.4); house(g, 445.8, -1289.7, 457.5, -1269.9, N - 0.5, 19.9);
  if (hi) { house(g, 432, -1204, 441, -1193, T - 0.5, 19.2, L.panelGrey); coping(g, R(467.1, -1294, 423.4, -1294, 423.2, -1216), N); coping(g, R(454.95, -1216, 455, -1262.1, 467.1, -1262.1, 467.1, -1269.7), N); coping(g, R(447.3, -1157, 447.35, -1186.4, 454.9, -1186.4, 454.95, -1216, 423.2, -1216, 423.15, -1157), T); }
  return clean(g);
}
function north(hi: boolean): Geo {
  const g = new Geo(), T = 15.2, f = F(585.25, -1293.7, 467.1, -1294), q = F(467.1, -1269.7, 561.7, -1269.6); side(g, hi, f, { side: 'N', top: T, at: spread(0.8, 117.4), tall: third, door: [52, 66] }); side(g, hi, q, { side: 'n', top: T, at: spread(1, 93.8), tall: third, door: [40, 45] }); entrance(g, hi, q, 40, 45); side(g, hi, F(585.2, -1269.6, 585.25, -1293.7), { side: 'E', top: T, at: spread(0.6, 23.5), tall: third });
  // the theatre on Gerrard Street: a row of doors under a flat roof
  entrance(g, hi, f, 52, 66); g.use(L.frameDark); slab(g, f, 51.4, 3.4, 66.6, 3.85, hi ? 0.21 : 0.06, 2.6); if (hi) { text(g, f, 'THE CHRYSALIS', 59, 3.86, 0.5, { weight: 0.12, face: L.letterWhite, side: L.alu, depth: 0.05, d: 2.4, center: true }); g.use(LAMPS); for (let u = 53; u < 66; u += 1.5) g.quad(f.p(u - 0.2, 3.39, 1.1), f.p(u + 0.2, 3.39, 1.1), f.p(u + 0.2, 3.39, 1.5), f.p(u - 0.2, 3.39, 1.5)); }
  g.use(M.concrete); g.cap(R(467.1, -1294, 467.1, -1269.7, 561.7, -1269.6, 585.2, -1269.6, 585.25, -1293.7), T - 0.45); if (hi) { house(g, 500, -1287, 520, -1277, T - 0.5, 17.9, L.panelGrey); coping(g, R(585.2, -1269.6, 585.25, -1293.7, 467.1, -1294), T); coping(g, R(467.1, -1269.7, 561.7, -1269.6), T); }
  return clean(g);
}
/** Storey of green glass on the roof. */
function green(g: Geo, hi: boolean, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): void {
  for (const f of [F(x0, z0, x0, z1), F(x0, z1, x1, z1), F(x1, z1, x1, z0), F(x1, z0, x0, z0)]) { g.use(TEAL); sheet(g, f, rect(0, y0, f.len, y1)); if (!hi) continue; g.use(L.alu); const n = Math.round(f.len / 1.05); for (let i = 0; i <= n; i++) slab(g, f, (f.len * i) / n - 0.035, y0, (f.len * i) / n + 0.035, y1 - 0.1, 0, 0.06, 'tb'); if (y1 - y0 > 3) slab(g, f, 0, y1 - 1.5, f.len, y1 - 1.43, 0, 0.05, 'lr'); slab(g, f, -0.09, y1 - 0.12, f.len + 0.09, y1 + 0.02, -0.1, 0.09, 'lr'); }
  g.use(M.concrete); g.cap(R(x0, z0, x0, z1, x1, z1, x1, z0), y1 - 0.02);
}
/** Lattice mast with four legs that run together in a curve, red and white by turns; aerials on two arms. */
function mast(g: Geo, hi: boolean, x: number, y: number, z: number): void {
  const W: readonly V2[] = hi ? [[0, 3.75], [1.5, 3], [3.1, 2.42], [4.8, 1.96], [6.6, 1.6], [8.4, 1.33], [10.4, 1.12], [12.4, 0.96], [14.4, 0.84], [16.4, 0.74], [18.4, 0.66], [20.3, 0.6], [22, 0.56]] : [[0, 3.75], [4.8, 1.96], [12.4, 0.96], [22, 0.56]], c = (k: number, i: number): [number, number, number] => { const [h, w] = W[k]!; return P(x + (i === 0 || i === 3 ? -w : w), y + h, z + (i < 2 ? -w : w)); };
  for (let k = 0; k + 1 < W.length; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, up: [number, number, number] = [0, 1, 0]; g.use(k % 2 ? MASTW : MASTR); beam(g, c(k, i), c(k + 1, i), hi ? 0.15 : 0.2, hi ? 0.15 : 0.2, [1, 0, 0], false); beam(g, c(k, i), c(k + 1, j), hi ? 0.07 : 0.16, hi ? 0.07 : 0.16, up, false); if (hi) { beam(g, c(k, j), c(k + 1, i), 0.06, 0.06, up, false); beam(g, c(k + 1, i), c(k + 1, j), 0.09, 0.09, up, false); } }
  g.use(L.alu); for (const [dz, l] of [[-1, 4.6], [1, 3.6]] as const) { beam(g, P(x, y + 21.6, z), P(x, y + 21.5, z + dz * l), 0.14); if (hi) beam(g, P(x, y + 20.6, z), P(x, y + 21.4, z + dz * l * 0.6), 0.08); }
  g.use(L.steelWhite); for (const [dz, a, b, w] of [[-4.6, 19.6, 24, 0.34], [-4.2, 20.6, 22.6, 0.26], [-0.6, 22.4, 26, 0.36], [3.6, 17, 25.8, 0.06]] as const) beam(g, P(x, y + a, z + dz), P(x, y + b, z + dz), w, w, [1, 0, 0]); g.use(L.alu); beam(g, P(x, y + 22, z), P(x, y + 28, z), 0.08, 0.08, [1, 0, 0]);
  if (hi) for (const [h, a] of [[18.4, 0.6], [10.4, 2.4], [9.2, 4.2]] as const) { const q = P(x + Math.cos(a) * 1.5, y + h, z + Math.sin(a) * 1.5); g.use(L.steelWhite); g.lathe(q[0], q[2], [[0.55, q[1] - 0.18], [0.55, q[1] + 0.18], [0.02, q[1] + 0.3]], 12); g.lathe(q[0], q[2], [[0.02, q[1] - 0.18], [0.55, q[1] - 0.18]], 12); }
  g.use(M.beacon); { const q = P(x, y + 28.15, z); g.box(q[0], q[1], q[2], 0.3, 0.3, 0.3, 'y'); }
}
function east(hi: boolean): Geo {
  const g = new Geo(), T = 17.1, C = 17.8, mid = F(586.8, -1192.6, 586.8, -1233.8), quad = F(560.1, -1233.8, 560.1, -1192.6), long = { top: T, at: spread(0.6, 35.2), tall: third };
  side(g, hi, F(585.05, -1156.7, 585.15, -1192.6), { side: 'E', ...long }); side(g, hi, F(585.15, -1233.8, 585.2, -1269.6), { side: 'E', ...long }); side(g, hi, F(561.7, -1269.6, 561.7, -1233.8), { side: 'o', ...long }); side(g, hi, F(561.6, -1192.6, 561.6, -1156.7), { side: 'o', ...long });
  side(g, hi, mid, { side: 'E', top: C, skin: STONE, at: spread(0.8, 40.4, 4), tall: every, signs: true, door: [17, 24.2] }); entrance(g, hi, mid, 17, 24.2, 'KERR HALL EAST'); side(g, hi, quad, { side: 'o', top: C, skin: STONE, at: spread(0.8, 40.4), tall: third, door: [18, 23] }); entrance(g, hi, quad, 18, 23);
  blank(g, hi, F(585.15, -1192.6, 586.8, -1192.6), C, STONE); blank(g, hi, F(586.8, -1233.8, 585.15, -1233.8), C, STONE); blank(g, hi, F(560.1, -1192.6, 561.6, -1192.6), C, STONE); blank(g, hi, F(561.7, -1233.8, 560.1, -1233.8), C, STONE); blank(g, hi, F(561.6, -1192.6, 585.15, -1192.6), C, BRICK, T - 0.5); blank(g, hi, F(585.15, -1233.8, 561.7, -1233.8), C, BRICK, T - 0.5); blank(g, hi, F(585.2, -1269.6, 561.7, -1269.6), T, BRICK, 14.7);
  g.use(M.concrete); g.cap(R(561.6, -1192.6, 561.6, -1156.7, 585.05, -1156.7, 585.15, -1192.6), T - 0.45); g.cap(R(561.7, -1269.6, 561.7, -1233.8, 585.15, -1233.8, 585.2, -1269.6), T - 0.45); g.cap(R(560.1, -1233.8, 560.1, -1192.6, 586.8, -1192.6, 586.8, -1233.8), C - 0.45); green(g, hi, 564.2, -1228.6, 579.9, -1197.6, C - 0.5, 21.35); green(g, hi, 565.4, -1218.4, 578.2, -1205.4, 21.33, 23.5); mast(g, hi, 571.8, 23.5, -1211.9);
  if (hi) { house(g, 568, -1252, 576, -1243, T - 0.5, 19, L.panelGrey); coping(g, R(585.05, -1156.7, 585.15, -1192.6), T); coping(g, R(585.15, -1233.8, 585.2, -1269.6, 561.7, -1269.6, 561.7, -1233.8), T); coping(g, R(561.6, -1192.6, 561.6, -1156.7), T); coping(g, R(560.1, -1233.8, 560.1, -1192.6, 586.8, -1192.6, 586.8, -1233.8), C, true); }
  return clean(g);
}

const box = (x: number, z: number): number[] => [x - 1.2, z - 1.2, x - 1.2, z + 1.2, x + 1.2, z + 1.2, x + 1.2, z - 1.2], ALL = 'Brick wings round the green Quad, finished in 1963. A copper roof with a clock turret looks over Gould Street, and two arches lead in to the lawn.';
const piers = (x0: number, x1: number): number[][] => [-1135.25, -1148.5].flatMap((z) => [[x0, x0 + 0.75], [x0 + 2.35, x0 + 3.4], [x1 - 3.4, x1 - 2.35], [x1 - 0.75, x1]].map(([a, b]) => ringRect(a!, z - 0.7, b!, z)));
const lampsIn = (x: number): PropLight[] => [-1145.6, -1138.8].map((z) => ({ pos: P(x, 4.85, z), color: [1, 0.92, 0.78], intensity: 30, range: 9, dir: [0, -1, 0], cone: 1.4 }));
const wing = (id: string, name: string, at: readonly [number, number], build: (hi: boolean) => Geo, view: LandmarkDef['view'], solid: number[][], lights: PropLight[] = []): LandmarkDef => ({ id, name, blurb: ALL, x: OX, z: OZ, yaw: 0, clear: [box(...at)], view, build: () => ({ geo: build(true), far: build(false), solid, lights }) });
export const tmuKerrSouth = wing('tmu-kerr-south', 'Kerr Hall', [504.5, -1142.4], south, lookFrom(478, -1113, 505, -1133), [[423.15, -1157, 423.15, -1133.3, 476.5, -1133.3, 476.5, -1156.9], [489.6, -1151.8, 489.6, -1132.7, 519.35, -1132.7, 519.35, -1151.8], [532.45, -1156.7, 532.45, -1132.6, 585, -1132.6, 585, -1156.7], ...piers(476.5, 489.6), ...piers(519.35, 532.45)], [...lampsIn(483), ...lampsIn(525.9)]);
export const tmuKerrWest = wing('tmu-kerr-west', 'Kerr Hall West', [439.4, -1212], west, lookFrom(412, -1180, 423, -1200), [[423.4, -1294, 423.15, -1157, 447.3, -1157, 447.35, -1186.4, 454.9, -1186.4, 455, -1262.1, 467.1, -1262.1, 467.1, -1294]]);
export const tmuKerrNorth = wing('tmu-kerr-north', 'Kerr Hall North', [496.4, -1279.7], north, lookFrom(530, -1306, 526, -1294), [[467.1, -1294, 467.1, -1269.7, 561.7, -1269.6, 585.2, -1269.6, 585.25, -1293.7]]);
export const tmuKerrEast = wing('tmu-kerr-east', 'Kerr Hall East', [575, -1213], east, lookFrom(604, -1192, 587, -1213), [[561.6, -1192.6, 561.6, -1156.7, 585.05, -1156.7, 585.15, -1192.6, 586.8, -1192.6, 586.8, -1233.8, 585.15, -1233.8, 585.2, -1269.6, 561.7, -1269.6, 561.7, -1233.8, 560.1, -1233.8, 560.1, -1192.6]]);
