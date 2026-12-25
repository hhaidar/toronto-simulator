/**
 * 33 Dundas Street East, the studios of Citytv and OMNI on the east side of Victoria Street: a tall board of lamps in front of a round cage of
 * steel mesh on a drum, the glass wing that bridges the old end of Dundas Square, the round corner of the main block with its machinery on the roof.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { ScreenPanel } from '../../world/screens.ts';
import { D2R, Face, TAU, beam, clean, lookFrom, rail, rect, sheet, shift, slab, sweep } from './kit.ts';
import { FacadeStyle, PANES, rec } from './facade.ts';
import { GL, L, M } from './mats.ts';
import { CASE, INK, fit, ledWall, lit, paint, prism, wrapPanels } from './signage.ts';
import type { LandmarkDef } from './types.ts';

const OX = 430, OZ = -914, W = (r: readonly number[]): number[] => shift([...r], -OX, -OZ), wall = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const TILE = defineMaterial('lm.ctv.tile', { color: [0.5, 0.51, 0.51], rough: 0.42, metal: 0.35 }), SLATE = defineMaterial('lm.ctv.slate', { color: [0.17, 0.175, 0.185], rough: 0.45, metal: 0.4 }), LINE = defineMaterial('lm.ctv.joint', { color: [0.1, 0.1, 0.11], rough: 0.8 }), CONC = defineMaterial('lm.ctv.concrete', { color: [0.6, 0.595, 0.57], rough: 0.85, tex: 'concrete' });
const MESH = defineMaterial('lm.ctv.mesh', { color: [0.4, 0.41, 0.42], rough: 0.5, metal: 0.6 }), FRAMING = defineMaterial('lm.ctv.frame', { color: [0.8, 0.81, 0.8], rough: 0.45 }), DUCT = defineMaterial('lm.ctv.duct', { color: [0.74, 0.75, 0.75], rough: 0.4, metal: 0.3 }), PLANT = paint('ctv.plant', [0.72, 0.5, 0.06]), TEAL = lit('ctv.teal', [0.03, 0.42, 0.52], 0.8), TURF = defineMaterial('lm.ctv.turf', { color: [0.13, 0.27, 0.09], rough: 0.95 }), DECK = defineMaterial('lm.ctv.deck', { color: [0.36, 0.36, 0.36], rough: 0.8 }), UNDER = defineMaterial('lm.ctv.soffit', { color: [0.3, 0.12, 0.1], rough: 0.7 });
const RINGS = [lit('ctv.r', [0.75, 0.07, 0.08], 1.2), lit('ctv.g', [0.35, 0.72, 0.12], 1.2), lit('ctv.b', [0.05, 0.4, 0.7], 1.2)];

/** Round cage, the board in front of it, the base with its round nose, the wing over the passage, main block with the round corner, back block. */
const CAGE = { x: 421.3, z: -929.1, r: 5.4 }, LED = [416.55, -934.1, 416.55, -923.9], LED0 = 21.05, LED1 = 48.4, LED_LIST = 19;
const BASE = [416.9, -925.6, 429.2, -925.4, 427.3, -927.6, 426.7, -928.2, 424.4, -930.4, 421.2, -933.1, 419.8, -933.4, 418.3, -933, 417.6, -932.7, 417.1, -931.9];
const WING = [416.75, -911.8, 417.4, -913.6, 419.2, -915.8, 421.7, -917.1, 424.5, -917.7, 435, -917.8, 432.5, -921.2, 430.2, -924.3, 429.2, -925.4, 416.9, -925.6];
const MAIN = [416.8, -903.3, 453.2, -902.9, 452.9, -914.9, 445.9, -917.9, 435, -917.8, 424.5, -917.7, 421.7, -917.1, 419.2, -915.8, 417.4, -913.6, 416.7, -911.8], BACK = [416.9, -894.7, 448.3, -894.3, 453.4, -894.2, 453.2, -902.9, 416.8, -903.3];
/** North edge of the main block from the west wall round the corner to the chamfer, walked with the building on the left. */
const NOSE = [452.9, -914.9, 445.9, -917.9, 435, -917.8, 424.5, -917.7, 421.7, -917.1, 419.2, -915.8, 417.4, -913.6, 416.7, -911.8, 416.75, -907], arc = (r: number, a0: number, a1: number, n: number): number[] => { const o: number[] = []; for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * D2R; o.push(CAGE.x + Math.cos(a) * r, CAGE.z + Math.sin(a) * r); } return o; };
/** The west front, u from north to south. */
const F = wall(416.75, -925.6, 416.75, -894.7), H = wall(416.8, -907, 416.8, -894.7);

function tower(g: Geo, hi: boolean): void {
  const c = CAGE, n = hi ? 24 : 10, OPEN = 133 * D2R, at = (r: number, i: number, y: number, k = n): V3 => P(c.x + Math.cos((i / k) * 2 * OPEN - OPEN) * r, y, c.z + Math.sin((i / k) * 2 * OPEN - OPEN) * r), far = (r: number, i: number, y: number, k: number): V3 => P(c.x + Math.cos((i / k) * TAU + 0.26) * r * (Math.cos((i / k) * TAU + 0.26) < -0.7 ? 0.7 : 1), y, c.z + Math.sin((i / k) * TAU + 0.26) * r);
  ledWall(g, hi, W(LED), LED0, LED1, LED_LIST, 0.6, 0.32);
  // cage, open behind the board: posts, and rings of mesh that let the sky through
  g.use(MESH); const rows = hi ? 27 : 8, y0 = 18.9, y1 = 50.3, band = hi ? 0.34 : 1.5; for (let j = 0; j <= rows; j++) { const y = y0 + ((y1 - band - y0) * j) / rows; for (let i = 0; i < n; i++) { const a = at(c.r, i, y), b = at(c.r, i + 1, y), a2 = at(c.r, i, y + band), b2 = at(c.r, i + 1, y + band); g.quad(b, a, a2, b2); g.quad(a, b, b2, a2); } }
  const posts = hi ? 12 : 6; for (let i = 0; i <= posts; i++) beam(g, at(c.r - 0.12, i, 17.5, posts), at(c.r - 0.12, i, y1, posts), 0.16, 0.16, [0, 0, 1], false);
  g.use(M.galvanised); for (const y of hi ? [22, 30.8, 39.6, 48.2] : [48.2]) for (let i = 0; i < 6; i++) { beam(g, far(c.r - 0.2, i, y, 6), far(c.r - 0.2, i + 2, y, 6), 0.14, 0.18, [0, 1, 0], false); if (hi) beam(g, far(c.r - 0.2, i, y, 12), far(c.r - 0.2, i + 6, y, 12), 0.12, 0.16, [0, 1, 0], false); }
  if (hi) { // arms between cage and board, walkway under the board with its lattice
    for (const y of [22, 28, 34, 40, 46.5]) for (const z of [-933, -930.4, -927.8, -925]) { const dx = Math.sqrt(Math.max(0, c.r * c.r - (z - c.z) ** 2)); beam(g, P(c.x - dx + 0.1, y, z), P(417.1, y, z), 0.1, 0.1, [0, 1, 0], false); }
    g.use(CASE); for (const [z, z2] of [[-934.1, -931.5], [-931.5, -929], [-929, -926.5], [-926.5, -923.9]] as const) { beam(g, P(416.7, 18, z), P(416.7, 20.7, z), 0.09, 0.09, [1, 0, 0], false); beam(g, P(416.7, 18, z), P(416.7, 20.7, z2), 0.06, 0.06, [1, 0, 0], false); beam(g, P(417.9, 18, z), P(417.9, 20.7, z2), 0.06, 0.06, [1, 0, 0], false); beam(g, P(416.7, 19.3, z), P(418.4, 19.3, z), 0.07, 0.07, [0, 1, 0], false); }
    beam(g, P(416.7, 18, -923.9), P(416.7, 20.7, -923.9), 0.09, 0.09, [1, 0, 0], false); for (const y of [18, 19.3]) beam(g, P(416.7, y, -934.1), P(416.7, y, -923.9), 0.08, 0.08, [0, 1, 0], false); g.use(M.galvanised); g.box(417.3 - OX, 19.3, -929 - OZ, 1.2, 0.06, 10.2); fit(g, hi, wall(416.5, -931.4, 416.5, -926.6), 'sans', 'branded cities', 0.2, 4.6, 19.75, 0.62, INK.white, { d: 0, depth: 0.04 });
  }
  // the name on top, thick white letters on a low steel frame
  const t = wall(417, -934, 417, -924), y = 49.75; fit(g, hi, t, 'geo', 'Citytv', 0.35, 9.75, y, 2.75, L.letterWhite, { d: -0.3, depth: 0.6, side: FRAMING, sx: 1.4 }); g.use(M.galvanised); for (const u of hi ? [0.8, 2.3, 3.6, 5.2, 6.8, 8.6] : [0.8, 8.6]) { beam(g, t.p(u, 48.6, 0), t.p(u, y + 0.5, 0), 0.1, 0.1, [1, 0, 0], false); if (hi) beam(g, t.p(u, y + 0.3, -0.1), t.p(u, 48.6, -1.6), 0.07, 0.07, [0, 0, 1], false); } beam(g, t.p(0.2, y - 0.1, 0), t.p(9.8, y - 0.1, 0), 0.16, 0.16, [0, 1, 0]);
}

/** Drum cap, the base below it with its square metal panels, and the white column at the end of the wing. */
function base(g: Geo, hi: boolean): void {
  const cap = W(arc(6.15, -180, 180, hi ? 28 : 12).slice(0, -2)), nose = W([416.9, -925.6, 417.1, -931.9, 417.6, -932.7, 418.3, -933, 419.8, -933.4, 421.2, -933.1, 424.4, -930.4, 426.7, -928.2, 427.3, -927.6, 429.2, -925.4]), wallLine = [...nose].reduceRight<number[]>((o, _, i, a) => (i % 2 ? o : [...o, a[i]!, a[i + 1]!]), []);
  g.use(CONC); prism(g, cap, 16.3, 17.62); g.use(TILE); prism(g, W(BASE), 0.15, 16.35, false, false); g.use(CASE); sweep(g, wallLine, false, [[0, 14.9], [0.22, 14.9], [0.22, 16.34], [0, 16.34]], 0, true);
  g.use(SLATE); sweep(g, wallLine, false, [[0, 11.2], [0.05, 11.2], [0.05, 14.92], [0, 14.92]], 0, true); g.use(CONC); sweep(g, wallLine, false, [[0, 0.15], [0.09, 0.15], [0.09, 0.75], [0, 0.8]], 0, true);
  if (hi) { g.use(LINE); for (let v = 2; v < 11; v += 1.16) sweep(g, wallLine, false, [[0, v - 0.014], [0.012, v - 0.014], [0.012, v + 0.014], [0, v + 0.014]], 0, false); for (let i = 0; i + 3 < wallLine.length; i += 2) { const f = Face.from(wallLine[i]!, wallLine[i + 1]!, wallLine[i + 2]!, wallLine[i + 3]!), k = Math.max(1, Math.round(f.len / 1.16)); for (let j = 0; j < k; j++) { const u = (f.len * j) / k; g.quad(f.p(u, 0.8, 0.012), f.p(u + 0.028, 0.8, 0.012), f.p(u + 0.028, 11.2, 0.012), f.p(u, 11.2, 0.012)); } } }
  // doors to the lifts, on the passage side
  const s = wall(417.6, -925.5, 429, -925.32); g.use(GL.lobby); sheet(g, s, rect(1.2, 0.15, 8.6, 5.6), [], 0.03); if (hi) { g.use(L.frameDark); for (let u = 1.2; u < 8.7; u += 1.233) slab(g, s, u - 0.04, 0.15, u + 0.04, 5.6, 0.03, 0.1, 'tb'); for (const v of [2.55, 5.56]) slab(g, s, 1.2, v, 8.6, v + 0.08, 0.03, 0.1, 'lr'); }
  g.use(FRAMING); if (hi) { g.cylinder(P(417.35, 0.15, -925.1), P(417.35, 16.4, -925.1), 0.44, 0.44, 14); g.cylinder(P(428.4, 0.15, -923.6), P(428.4, 6.9, -923.6), 0.36, 0.36, 12); } else for (const [x, z, y] of [[417.35, -925.1, 16.4], [428.4, -923.6, 6.9]] as const) beam(g, P(x, 0.15, z), P(x, y, z), 0.8, 0.8, [1, 0, 0], false);
}

/** Two glazed storeys in a white frame above the passage and along Victoria Street, black fascia over them, roof garden behind it. */
function wing(g: Geo, hi: boolean): void {
  const a = 0.75, b = 18.6, v0 = 7.75, v1 = 15.7, ring = W(WING); g.use(UNDER); g.cap(ring, 6.8, true); g.use(DECK); g.cap(ring, 16.95);
  // west front
  g.use(FRAMING); slab(g, F, 0.3, 6.8, 19, v0, -0.4, 0.45); slab(g, F, 0.3, v1, 19, 16.3, -0.4, 0.45); slab(g, F, 0.3, v0, a, v1, -0.4, 0.45, 'tb'); slab(g, F, b, v0, 19, v1, -0.4, 0.45, 'tb'); if (!hi) { g.use(GL.cool); sheet(g, F, rect(a, v0, b, v1), [], 0.06); }
  if (hi) { g.use(L.frameDark); const n = 11; for (let i = 1; i < n; i++) { const u = a + ((b - a) * i) / n; slab(g, F, u - 0.035, v0, u + 0.035, v1, 0.06, 0.17, 'tb'); } slab(g, F, a, 11.55, b, 11.95, 0.06, 0.15, 'lr'); for (const v of [9.6, 13.7]) slab(g, F, a, v, b, v + 0.05, 0.06, 0.12, 'lr'); }
  g.use(CASE); slab(g, F, -0.2, 16.29, F.len, 17.35, -0.5, 0.75); g.use(CONC); slab(g, F, 19, 6.8, F.len, 7.6, -0.3, 0.3);
  // north front over the passage
  const N = wall(435, -917.8, 429.2, -925.4); g.use(TILE); slab(g, N, 0, 6.8, N.len, 7.7, -0.3, 0.05); slab(g, N, 0, 15.6, N.len, 17.35, -0.3, 0.05); if (!hi) { g.use(GL.cool); sheet(g, N, rect(0, 7.7, N.len, 15.6), [], -0.02); } if (hi) { g.use(L.frameDark); for (let i = 1; i < 6; i++) { const u = (N.len * i) / 6; slab(g, N, u - 0.035, 7.7, u + 0.035, 15.6, -0.02, 0.09, 'tb'); } slab(g, N, 0, 11.5, N.len, 11.9, -0.02, 0.07, 'lr'); }
  if (!hi) return; g.use(TURF); g.box(420.6 - OX, 16.97, -921.4 - OZ, 5.6, 0.05, 6.4); g.box(427 - OX, 16.97, -921.6 - OZ, 3.2, 0.05, 5.4); rail(g, [P(417.2, 17.35, -924.4), P(417.2, 17.35, -913.4)], 1.05, { every: 1.5, glass: GL.rail, metal: L.alu }); rail(g, [P(434.4, 17.35, -918.2), P(429, 17.35, -925)], 1.05, { every: 1.5, glass: GL.rail, metal: L.alu });
  g.use(M.lampWhite); for (const [x, z] of [[419.4, -923.6], [419.4, -920.2], [423.6, -923.6], [423.6, -920.2], [427.6, -921.8]] as const) g.box(x - OX, 6.79, z - OZ, 0.5, 0.03, 0.5, 'Y'); for (const [u, w] of [[0.3, 0.9], [18, 18.8]] as const) { g.use(CONC); slab(g, F, u, 6.4, w, 6.82, -0.35, 0.35); }
}

/** Main block: dark glass at the pavement with a canopy, glass bow above the fascia with a pale cornice, panel wall with the two names, machinery. */
function block(g: Geo, hi: boolean): void {
  const nose = W(NOSE), top = W(MAIN); g.use(CONC); sweep(g, nose, false, [[0, 20.25], [0.5, 20.32], [0.62, 20.45], [0.62, 21.5], [-0.3, 21.5]], 0, true); g.use(M.galvanised); g.cap(top, 21.35);
  // the glass bow's grid
  if (hi) { g.use(L.frameWhite); for (const v of [17.38, 18.35, 19.3, 20.2]) sweep(g, nose, false, [[0, v], [0.09, v], [0.09, v + 0.07], [0, v + 0.07]], 0, false); for (let i = 0; i + 3 < nose.length; i += 2) { const f = Face.from(nose[i]!, nose[i + 1]!, nose[i + 2]!, nose[i + 3]!), k = Math.max(1, Math.round(f.len / 1.05)); for (let j = 0; j < k; j++) slab(g, f, (f.len * j) / k - 0.03, 17.3, (f.len * j) / k + 0.03, 20.3, 0, 0.1, 'tb'); } }
  g.use(CASE); sweep(g, W([435, -917.8, 424.5, -917.7, 421.7, -917.1, 419.2, -915.8, 417.4, -913.6, 416.7, -911.8, 416.8, -894.7]), false, [[0, 5.35], [0.12, 5.35], [0.12, 6.85], [0, 6.85]], 0, true);
  // storefront on Victoria Street and round the corner into the passage
  const line = W([447, -917.85, 435, -917.8, 424.5, -917.7, 421.7, -917.1, 419.2, -915.8, 417.4, -913.6, 416.7, -911.8, 416.8, -894.7]); for (let i = 0; i + 3 < line.length; i += 2) { const f = Face.from(line[i]!, line[i + 1]!, line[i + 2]!, line[i + 3]!), k = Math.max(1, Math.round(f.len / 2.1)); g.use(GL.lobby); sheet(g, f, rect(0, 0.6, f.len, 5.4), [], 0.05); g.use(SLATE); slab(g, f, 0, 0.15, f.len, 0.62, 0, 0.1, 'lr'); if (!hi) continue; g.use(L.frameDark); for (let j = 0; j <= k; j++) { const u = Math.min(f.len - 0.05, Math.max(0.05, (f.len * j) / k)); slab(g, f, u - 0.05, 0.6, u + 0.05, 5.4, 0.05, 0.16, 'tb'); } slab(g, f, 0, 3.3, f.len, 3.38, 0.05, 0.13, 'lr'); }
  // two metal walls with names
  g.use(SLATE); slab(g, H, 0, 17.35, H.len, 25.7, -0.5, 0.1); slab(g, H, 0.012, 7.6, H.len, 16.29, -0.3, 0.062); if (hi) { g.use(LINE); for (let v = 18.9; v < 25.6; v += 1.55) g.quad(H.p(0, v - 0.015, 0.105), H.p(H.len, v - 0.015, 0.105), H.p(H.len, v + 0.015, 0.105), H.p(0, v + 0.015, 0.105)); for (let u = 1.54; u < H.len; u += 1.54) g.quad(H.p(u - 0.015, 17.4, 0.105), H.p(u + 0.015, 17.4, 0.105), H.p(u + 0.015, 25.6, 0.105), H.p(u - 0.015, 25.6, 0.105)); }
  const um = 6.1; fit(g, hi, H, 'black', 'OMNI', um - 3.3, um + 3.3, 18.2, 1.35, INK.white, { d: 0.12, depth: 0.12, track: 0.1, sx: 1.3 });
  // ring of three coloured bows, each getting thicker as it goes round
  RINGS.forEach((m, q) => { g.use(m); const k = hi ? 16 : 6, a0 = (90 + q * 120) * D2R, R3 = (t: number, r: number, d: number): V3 => { const a = a0 - t * 2.35; return H.p(um + Math.cos(a) * r, 22.3 + Math.sin(a) * r, d); }; for (let i = 0; i < k; i++) { const t = i / k, u = (i + 1) / k, r1 = (x: number) => 1.95 - x * 0.12, r0 = (x: number) => 1.9 - 0.14 - Math.sin(x * Math.PI) * 0.42 - x * 0.12, d = 0.16 + q * 0.012; g.quad2(R3(u, r0(u), d), R3(t, r0(t), d), R3(t, r1(t), d), R3(u, r1(u), d)); } });
  g.use(CASE); slab(g, H, 0.3, 7.9, 7.8, 14.2, 0.05, 0.22); g.use(TEAL); sheet(g, H, rect(0.42, 8.02, 7.68, 14.08), [], 0.226); fit(g, hi, H, 'black', 'Citytv', 1, 7.1, 11.1, 1.65, INK.white, { d: 0.23, depth: 0.03, sx: 1.15 }); if (hi) fit(g, hi, H, 'sans', 'citytv.com', 3, 6.8, 9, 0.5, INK.white, { d: 0.23, depth: 0.02 });
  // machinery: pale ducts on legs across both roofs, the yellow generator, two coolers with fans, a mast
  const D = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: number) => { g.use(m); g.box((x0 + x1) / 2 - OX, (y0 + y1) / 2, (z0 + z1) / 2 - OZ, x1 - x0, y1 - y0, z1 - z0); };
  D(425.3, 23.4, -908.2, 446, 26.4, -905.4, DUCT); for (const x of [426.4, 429.4, 438.8, 442.4]) { D(x, 26.4, -907.6, x + 1.7, 28, -896.8, DUCT); if (hi) D(x + 0.2, 26, -898.6, x + 1.5, 26.5, -897.2, M.galvanised); } D(425.6, 21.4, -913.6, 431.6, 23.6, -911.3, PLANT); for (const x of [433.2, 440.2]) { D(x, 21.9, -914.4, x + 5.6, 24, -910.2, L.panelGrey); if (hi) { g.use(CASE); g.cylinder(P(x + 2.8, 24, -912.3), P(x + 2.8, 24.35, -912.3), 1.5, 1.5, 18); g.use(M.galvanised); for (let i = 0; i < 4; i++) beam(g, P(x + 2.8 - Math.cos(i * 0.785) * 1.4, 24.38, -912.3 - Math.sin(i * 0.785) * 1.4), P(x + 2.8 + Math.cos(i * 0.785) * 1.4, 24.38, -912.3 + Math.sin(i * 0.785) * 1.4), 0.26, 0.03, [0, 1, 0], false); } }
  if (!hi) return; g.use(M.galvanised); for (const x of [426, 432, 438, 445]) for (const z of [-908, -905.6]) beam(g, P(x, 21.35, z), P(x, 23.45, z), 0.14, 0.14, [1, 0, 0], false); for (const x of [433.2, 440.2]) for (const dx of [0.4, 5.2]) for (const z of [-914, -910.6]) beam(g, P(x + dx, 21.35, z), P(x + dx, 21.95, z), 0.16, 0.16, [1, 0, 0], false);
  const mast = P(419.6, 21.35, -913); for (const [dx, dz] of [[0, 0], [1.1, 0], [0.55, 0.95]] as const) beam(g, [mast[0] + dx, mast[1], mast[2] + dz], [mast[0] + dx * 0.7, 27.4, mast[2] + dz * 0.7], 0.07, 0.07, [0, 0, 1], false); for (let y = 22.2; y < 27.2; y += 1.2) { beam(g, [mast[0], y, mast[2]], [mast[0] + 0.95, y + 0.6, mast[2]], 0.05, 0.05, [0, 0, 1], false); beam(g, [mast[0] + 0.95, y + 0.6, mast[2]], [mast[0] + 0.5, y + 1.1, mast[2] + 0.8], 0.05, 0.05, [0, 1, 0], false); }
  rail(g, [P(436, 21.5, -917.5), P(445.8, 21.5, -917.5), P(452.4, 21.5, -914.6), P(452.7, 21.5, -903.4)], 1.05, { every: 2, metal: M.galvanised });
}

export const CITYTV_PANELS: ScreenPanel[] = wrapPanels(LED, LED0, LED1, LED_LIST, 1);
function records() {
  const grey: [number, number, number] = [122, 124, 126], o = { use: 0, seed: 41, glass: [66, 84, 92] as [number, number, number], trim: [90, 92, 95] as [number, number, number] };
  return [rec([416.72, -907.5, 422, -907.5, 422, -917, 434.9, -917.9, 429.1, -925.45, 416.72, -925.45], 7.7, 15.75, FacadeStyle.GlassCurtain, { ...o, wall: [70, 72, 76], trim: [60, 62, 66], floorH: 4.02, bayW: 1.62, tier: 1, seed: 44, skin: PANES }), rec(MAIN, 6.8, 17.3, FacadeStyle.ModernPodium, { ...o, wall: grey, floorH: 5, bayW: 4.2, tier: 0 }), rec(MAIN, 17.3, 20.3, FacadeStyle.GlassCurtain, { ...o, wall: [190, 192, 192], floorH: 3, bayW: 1.05, tier: 1, skin: PANES }), rec(MAIN, 0, 6.8, FacadeStyle.ModernPodium, { ...o, wall: [72, 74, 78], floorH: 5, groundH: 5.4, bayW: 4.2, tier: 0 }), rec(BACK, 0, 26, FacadeStyle.ModernPodium, { ...o, wall: grey, floorH: 4.2, groundH: 5.4, bayW: 4.4, tier: 0, seed: 42 })];
}
function build() {
  const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[hi, true], [lo, false]] as const) { tower(g, h); base(g, h); wing(g, h); block(g, h); }
  return { geo: clean(hi), far: clean(lo), buildings: records(), solid: [BASE, MAIN, BACK], lights: [{ pos: P(422.5, 6.5, -921.6), color: [1, 0.92, 0.8] as [number, number, number], intensity: 34, range: 14, dir: [0, -1, 0] as V3, cone: 1.4 }] };
}
export const citytv: LandmarkDef = {
  id: 'citytv', name: 'Citytv and OMNI, 33 Dundas Street East', blurb: 'Television studios at the east end of the square: the tall board of lamps in front of a round steel cage, and a glass wing over the old end of Dundas Square.',
  x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(362, -930, 420, -926), build,
};
