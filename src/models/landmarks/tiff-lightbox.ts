/**
 * TIFF Lightbox, King and John (KPMB, 2010): home of the film festival. A deep arcade behind round columns under a black canopy whose edge
 * carries a running line of lights; a glazed restaurant floor; over it a floating box of pale fritted glass in level bands, two black boxes, a folded roof edge
 * and a stepped roof in the manner of the Villa Malaparte; a wing of sand-coloured precast on John Street. Festival Tower above it stays a
 * building of the city, the restaurant at the corner a shop of the city (grounds.ts).
 */
import { Geo, m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { clean, Face, lerp, lookFrom, rect, reveal, sheet, shift, slab, sweep, text } from './kit.ts';
import { letters } from './letters.ts';
import { TIFF } from './grounds.ts';
import { hall } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import { bill, DARK, INKS, leaves, OPAL, pane, ROOF, STEEL } from './playhouse.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -744, OZ = -190, R = (...r: number[]): number[] => shift(r, -OX, -OZ), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const frit = (n: string, color: [number, number, number], emit: number): number => defineMaterial(`lm.tf.frit.${n}`, { color, rough: 0.16, emissive: [0.9, 0.95, 1], emit, channel: Emit.Night });
const FRIT = [frit('a', [0.7, 0.725, 0.725], 0.17), frit('b', [0.655, 0.685, 0.69], 0.14), frit('c', [0.745, 0.765, 0.76], 0.21), frit('d', [0.57, 0.65, 0.63], 0.15)], ALU = defineMaterial('lm.tf.alu', { color: [0.56, 0.575, 0.585], rough: 0.42, metal: 0.55 }), GREY = defineMaterial('lm.tf.grey', { color: [0.3, 0.31, 0.325], rough: 0.5, metal: 0.4 });
const BLACK = defineMaterial('lm.tf.black', { color: [0.035, 0.036, 0.042], rough: 0.2 }), SEAM = defineMaterial('lm.tf.seam', { color: [0.13, 0.135, 0.145], rough: 0.5 }), SAND = defineMaterial('lm.tf.sand', { color: [0.62, 0.562, 0.472], rough: 0.88, tex: 'concrete' }), GROOVE = defineMaterial('lm.tf.groove', { color: [0.4, 0.355, 0.29], rough: 0.95 });
const ORANGE = defineMaterial('lm.tf.orange', { color: [0.86, 0.4, 0.09], rough: 0.4, emissive: [1, 0.42, 0.08], emit: 2.2, channel: Emit.Night }), SLOT = defineMaterial('lm.tf.slot', { color: [0.85, 0.62, 0.78], rough: 0.4, emissive: [1, 0.32, 0.72], emit: 2.4, channel: Emit.Night, noSnow: true }), WHITE = defineMaterial('lm.tf.lamp', { color: [0.92, 0.92, 0.9], rough: 0.4, emissive: [1, 0.93, 0.84], emit: 6, channel: Emit.Night, noSnow: true });
/** What far models and rays see of the running line. */
const LINE = defineMaterial('lm.tf.line', { color: [0.03, 0.03, 0.033], rough: 0.3, emissive: [1, 0.9, 0.93], emit: 0.5, channel: Emit.Night, noSnow: true });
const TINTS = [[0.55, 0.12, 1], [0.12, 0.35, 1], [1, 0.14, 0.55], [0.1, 0.8, 1]].map((c, i) => defineMaterial(`lm.tf.led.${i}`, { color: [0.6, 0.6, 0.62], rough: 0.4, emissive: c as [number, number, number], emit: 7, channel: Emit.Night, noSnow: true }));

/** Plan (world): west end, where the plane steps forward, where the arcade ends in the corner shop, east wall. South planes: west part, floating box, glass of the arcade, of the restaurant; edge of the canopy; north wall. */
const XW = -788.4, XS = -757, XE = -698.7, ZW = -168.9, ZU = -167.6, ZG = -173.2, ZR = -169.7, ZC = -166.7, XC = -697.5, XR = -700.9, ZN = -212.7, ZJ = -184.4;
/** Heights: soffit and top of the canopy, soffit of the box, first band, foot and head of the terrace under the roof slab. */
const Y0 = TIFF.up, Y1 = 5.78, Y2 = 10.6, Y3 = 11.3, Y4 = 23.5, Y5 = 25.95, Y6 = 27, ROW = 0.94;
/** Roof edge along King Street: folded, rising to the corner. */
const FOLD: V2[] = [[XW, 21.4], [-780.5, 24.4], [-757, 24.0], [-743, 25], [-724, 26.48], [XE - 0.4, 26.48]];
const edgeAt = (x: number): number => { for (let i = 1; i < FOLD.length; i++) if (x <= FOLD[i]![0]) { const [a, p] = FOLD[i - 1]!, [b, q] = FOLD[i]!; return lerp(p, q, (x - a) / (b - a)); } return FOLD.at(-1)![1]; };

/** Level bands of fritted glass, every band in its own tone with single panels a shade off, here and there a run of clear dark panes. */
function bands(g: Geo, hi: boolean, f: Face, y0: number, top: (u: number) => number, seed: number): void {
  const rnd = rng(seed), n = Math.round(f.len / 1.5), w = f.len / n, U = (i: number): number => i * w; g.use(SEAM); const cut = 12, roof = Array.from({ length: cut + 1 }, (_, i): V2 => { const u = f.len * (1 - i / cut); return [u, top(u)]; }); sheet(g, f, [[0, y0], [f.len, y0], ...roof]);
  for (let r = 0; ; r++) {
    const v = y0 + r * ROW; if (v > Math.max(...roof.map((p) => p[1])) - 0.1) break; const dark = r % 4 === 2 || r % 7 === 5; let run = 0, clear = false; const tone = r ? [0, 2, 1, 2, 0, 1][r % 6]! : 3;
    if (!hi) { if (r % 2) continue; g.use(FRIT[(r >> 1) % 4]!); const a = top(0.05), b = top(f.len - 0.05); g.quad(f.p(0.05, v, 0.02), f.p(f.len - 0.05, v, 0.02), f.p(f.len - 0.05, Math.min(v + ROW * (dark ? 1 : 1.96), b), 0.02), f.p(0.05, Math.min(v + ROW * (dark ? 1 : 1.96), a), 0.02)); continue; }
    for (let i = 0; i < n; i++) {
      if (run-- <= 0) { clear = !clear && rnd() < (dark ? 0.7 : 0.09); run = Math.floor(clear ? 2 + rnd() * 7 : 2 + rnd() * 6); }
      const a = U(i) + 0.012, b = U(i + 1) - 0.012, p = Math.min(v + ROW - 0.024, top(a)), q = Math.min(v + ROW - 0.024, top(b)); if (p < v + 0.06 || q < v + 0.06) continue; const d = clear ? 0.012 : 0.03; g.use(clear ? (rnd() < 0.3 ? litGlass(rnd()) : GL.dark) : FRIT[rnd() < 0.22 ? (tone + 1) % 3 : tone]!); g.quad(f.p(a, v, d), f.p(b, v, d), f.p(b, q, d), f.p(a, p, d));
    }
  }
}

/** Black box on the front with fine seams. */
function blackBox(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, d0: number, d1: number): void {
  g.use(BLACK); slab(g, f, u0, v0, u1, v1, d0, d1, ''); if (!hi) return; g.use(SEAM); const n = Math.round((u1 - u0) / 1.5), m = Math.round((v1 - v0) / 2.3); for (let i = 1; i < n; i++) { const u = lerp(u0, u1, i / n); g.quad(f.p(u - 0.012, v0, d1 + 0.006), f.p(u + 0.012, v0, d1 + 0.006), f.p(u + 0.012, v1, d1 + 0.006), f.p(u - 0.012, v1, d1 + 0.006)); }
  for (let i = 1; i < m; i++) { const v = lerp(v0, v1, i / m); g.quad(f.p(u0, v - 0.012, d1 + 0.006), f.p(u1, v - 0.012, d1 + 0.006), f.p(u1, v + 0.012, d1 + 0.006), f.p(u0, v + 0.012, d1 + 0.006)); }
}

function king(g: Geo, hi: boolean): void {
  const west = F(XW, ZW, XS, ZW), box = F(XS, ZU, XE, ZU), john = F(XE, ZU, XE, ZJ);
  // floating box: bands, dark soffit, folded roof edge
  bands(g, hi, west, Y3, (u) => edgeAt(XW + u) - 0.05, 11); bands(g, hi, box, Y3, (u) => Math.min(edgeAt(XS + u) - 0.05, lerp(edgeAt(XS + u) - 0.05, Y4, Math.min(1, Math.max(0, (u - 33) / 1.5)))), 23); bands(g, hi, john, Y3, () => Y4, 31);
  g.use(GREY); const soffit = R(XW, ZW - 4, XW, ZW, XS, ZW, XS, ZU, XE, ZU, XE, ZJ, XE - 6, ZJ, XE - 6, ZW - 4); g.extrude(soffit, Y2, Y3, { top: false, bottom: true }); sweep(g, R(XW, ZW, XS, ZW, XS, ZU, XE, ZU, XE, ZJ), false, [[0.004, Y2 + 0.02], [0.35, Y2 + 0.02], [0.35, Y3], [0.004, Y3 + 0.02]], 0, false);
  // terrace under the roof slab: dark glass set back, the slab over it
  const back = F(-724, ZU - 2.2, XE - 2.2, ZU - 2.2), side = F(XE - 2.2, ZU - 2.2, XE - 2.2, ZJ); g.use(GL.dim); for (const q of [back, side]) sheet(g, q, rect(0, Y4 - 0.1, q.len, Y5 + 0.1)); g.use(BLACK); g.quad(...([[-724, ZU - 2.3], [-724, ZU], [-724, ZU], [-724, ZU - 2.3]].map(([x, z], i) => [x! - OX, i < 2 ? Y4 - 0.1 : Y5 + 0.1, z! - OZ]) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]])); g.use(ROOF); g.cap(R(-724, ZU - 2.3, -724, ZU, XE, ZU, XE, ZJ, XE - 2.3, ZJ, XE - 2.3, ZU - 2.3), Y4 - 0.04); g.use(GREY); sweep(g, R(-724, ZU, XE, ZU, XE, ZJ), false, [[0.03, Y4 - 0.16], [0.05, Y4 + 0.02], [-0.16, Y4 + 0.02], [-0.16, Y4 - 0.04]], 0, false);
  const slabRing = R(-724, ZJ, -724, ZU + 0.9, XE + 0.9, ZU + 0.9, XE + 0.9, ZJ); g.extrude(slabRing, Y5, Y6, { top: false, bottom: true }); g.use(ROOF); g.cap(slabRing, Y6 - 0.02); g.use(GREY);
  for (let i = 1; i < FOLD.length; i++) { const [xa, ya] = FOLD[i - 1]!, [xb, yb] = FOLD[i]!; if (xb > -723) break; const z = xa < XS - 1 ? ZW : ZU, A = (x: number, y: number, dz: number, dy: number): [number, number, number] => [x - OX, y + dy, z + dz - OZ]; for (const [p, q, r, s] of [[0.6, -0.5, 0.6, 0.5], [-1.8, -0.5, 0.6, -0.5], [0.6, 0.5, -1.8, 0.5]] as const) g.quad(A(xa, ya, p, q), A(xb, yb, p, q), A(xb, yb, r, s), A(xa, ya, r, s)); }
  const w0 = F(XW, ZN, XW, ZW); g.quad(w0.p(w0.len - 1.8, 20.9, 0), w0.p(w0.len + 0.6, 20.9, 0), w0.p(w0.len + 0.6, 21.9, 0), w0.p(w0.len - 1.8, 21.9, 0));
  // two black boxes; bars of coloured light between the bands
  const k = F(XW, ZU, XE, ZU); blackBox(g, hi, k, 29.6, 40.6, 12.2, 21.4, -1.4, 0.75); blackBox(g, hi, west, 7, 20.6, 9.4, 18.2, -0.2, 0.75);
  if (hi) for (let i = 0; i < 15; i++) { const u = 3.2 + i * 6.02, q = u < 31 ? west : box, e = u < 31 ? u : u - 31.4; if ((u > 5.6 && u < 22) || (u > 28 && u < 42) || e > q.len - 1) continue; g.use(TINTS[i % 4]!); slab(g, q, e - 0.045, Y3 + ROW, e + 0.045, Y3 + ROW * (6 + ((i * 5) % 6)), 0.03, 0.11); }
}

/** Ground floor and canopy: arcade with columns, doors, the ticker, the name. */
function street(g: Geo, hi: boolean): void {
  const k = F(XS, ZC, XC, ZC), j = F(XC, ZC, XC, ZN), can = R(XS, ZG - 0.4, XS, ZC, XC, ZC, XC, ZN, -701.35, ZN, -701.35, ZG - 0.4), glass = F(XS, ZG, TIFF.x0, ZG), west = F(XW, ZW - 0.3, XS, ZW - 0.3);
  g.use(BLACK); g.extrude(can, Y0, Y1, { top: true, bottom: true, topMat: ROOF });
  g.use(hi ? hall('ticker') : LINE); const h0 = Y0 + 0.08, tick = (f: Face, a: number, b: number, s: number): void => { g.quad(f.p(a, h0, 0.02), f.p(b, h0, 0.02), f.p(b, h0 + 0.62, 0.02), f.p(a, h0 + 0.62, 0.02), [[s, 0], [s + b - a, 0], [s + b - a, 0.62], [s, 0.62]]); }; tick(k, 0.3, k.len - 6.2, 0); tick(j, 5.4, 24, k.len);
  // glass of the lobby, of the shop end in the west, of the restaurant floor
  const up = F(XS, ZR, XR, ZR), upJ = F(XR, ZR, XR, ZJ), stepW = F(XS, ZG, XS, ZW - 0.3); if (hi) { pane(g, glass, 'tiffLobby', 0, 0.15, glass.len, Y0); pane(g, west, 'tiffLobby', 0, 0.15, west.len, Y0); pane(g, west, 'tiffUpper', 0, Y1, west.len, Y2, 5.9); pane(g, up, 'tiffUpper', 0, Y1, up.len, Y2, 5.9); pane(g, upJ, 'tiffCorner', 0, Y1, upJ.len, Y2, 5.9); } else { g.use(GL.warm); sheet(g, glass, rect(0, 0.1, glass.len, Y0)); sheet(g, west, rect(0, 0.1, west.len, Y2)); sheet(g, up, rect(0, Y1, up.len, Y2)); sheet(g, upJ, rect(0, Y1, upJ.len, Y2)); }
  g.use(BLACK); slab(g, west, 0, Y0, west.len, Y1, 0, 0.3, 'lr'); slab(g, west, 0, 0.1, west.len, 0.4, 0, 0.12, 'b'); for (const u of [0.15, 7.8, 15.5, 23.2, west.len - 0.15]) slab(g, west, u - 0.15, 0.1, u + 0.15, Y2, 0, 0.3, 'tb'); sheet(g, stepW, rect(0, 0.1, stepW.len, Y0)); sheet(g, F(XS, ZR, XS, ZW - 0.3), rect(0, Y1, 0.5, Y2));
  if (hi) { g.use(STEEL); for (const u of [4.6, 11.6]) leaves(g, west, u - 1.05, 2, { h: 2.5, d: 0 }); }
  // columns: concrete, two of them dressed as sign boxes
  const cols: [number, number, number][] = [...[-753.4, -746, -738.8, -731.2, -723.8, -716.4, -709].map((x): [number, number, number] => [x, -169.6, 0.42]), [-700.2, -169.6, 0.42], ...[-177.4, -185.4, -193.4, -201.4, -209.4].map((z): [number, number, number] => [-699.9, z, 0.36])];
  for (const [x, z, r] of cols) { g.use(M.concrete); g.cylinder([x - OX, 0.1, z - OZ], [x - OX, Y0 + 0.02, z - OZ], r, r, hi ? 20 : 6); if (hi && z === -169.6) g.cylinder([x - OX, Y1, z - OZ], [x - OX, Y2 + 0.02, z - OZ], 0.3, 0.3, 14); }
  if (!hi) return;
  for (const x of [-738.8, -731.2]) { const q = F(x - 0.62, -169.05, x + 0.62, -169.05); g.use(INKS.plum); slab(g, q, 0, 0.75, q.len, 4.15, -1.1, 0, ''); letters(g, q, 'geo', 'tiff', 0.62, 3.5, 0.26, { center: true, face: OPAL, d: 0.012, tol: 0.02 }); text(g, q, 'LIGHTBOX', 0.62, 3.22, 0.17, { center: true, face: OPAL, d: 0.012, weight: 0.14 }); g.use(OPAL); sheet(g, q, rect(0.24, 1.15, 1, 2.75), [], 0.012); text(g, q, x < -735 ? 'NOSFERATU' : 'THE GENERAL', 0.62, 2.42, 0.105, { center: true, face: INKS.ink, d: 0.02, weight: 0.17, sx: 0.8 }); g.use(INKS[x < -735 ? 'red' : 'sea']); g.quad(...(x < -735 ? [q.p(0.62, 1.4, 0.018), q.p(0.88, 1.75, 0.018), q.p(0.62, 2.2, 0.018), q.p(0.36, 1.75, 0.018)] : [q.p(0.34, 1.4, 0.018), q.p(0.9, 1.4, 0.018), q.p(0.9, 1.72, 0.018), q.p(0.34, 2.15, 0.018)]) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]); }
  // sliding doors in the middle, posts of the glazing, lit slots and lamps in the soffit
  const door = glass.len * 0.62; leaves(g, glass, door - 5.3, 4, { w: 1.25, h: 2.55 }); leaves(g, glass, door + 0.3, 4, { w: 1.25, h: 2.55 }); g.use(STEEL); slab(g, glass, 0, 2.72, glass.len, 2.8, 0, 0.09, 'lr'); for (let u = 0.05; u < glass.len; u += 1.45) if (u < door - 5.4 || u > door + 5.4) slab(g, glass, u - 0.03, 0.15, u + 0.03, Y0, 0, 0.09, 'tb'); for (const u of [door - 5.4, door, door + 5.4]) slab(g, glass, u - 0.07, 0.15, u + 0.07, Y0, 0, 0.12, 'tb');
  for (let i = 0; i < 15; i++) { const x = XS + 2.2 + i * 3.9, y = Y0 - 0.012, z0 = ZG + 0.7, z1 = ZC - 0.8; g.use(i % 3 === 1 ? SLOT : SEAM); g.quad([x - 0.05 - OX, y, z0 - OZ], [x + 0.05 - OX, y, z0 - OZ], [x + 0.05 - OX, y, z1 - OZ], [x - 0.05 - OX, y, z1 - OZ]); g.use(WHITE); for (const z of [-171.5, -168.2]) { const q = 0.08; g.quad([x + 1.95 - q - OX, y, z - q - OZ], [x + 1.95 + q - OX, y, z - q - OZ], [x + 1.95 + q - OX, y, z + q - OZ], [x + 1.95 - q - OX, y, z + q - OZ]); } }
  // the name over the doors and at the corner; restaurant glazing bars; glass rail of the corner terrace
  letters(g, F(XS, ZC - 0.25, XC, ZC - 0.25), 'geo', 'tiff', glass.len * 0.62, Y1 + 0.02, 1.75, { center: true, face: OPAL, side: ORANGE, depth: 0.32, d: 0, tol: 0.012 }); letters(g, k, 'geo', 'tiff', k.len - 5.9, Y0 + 0.2, 0.42, { face: OPAL, d: 0.015, tol: 0.015 }); text(g, k, 'LIGHTBOX', k.len - 4.55, Y0 + 0.22, 0.34, { face: OPAL, d: 0.015, weight: 0.14 }); letters(g, j, 'geo', 'tiff', 0.5, Y0 + 0.2, 0.42, { face: OPAL, d: 0.015, tol: 0.015 }); text(g, j, 'LIGHTBOX', 1.85, Y0 + 0.22, 0.34, { face: OPAL, d: 0.015, weight: 0.14 });
  g.use(DARK); for (const q of [up, upJ]) { const n = Math.round(q.len / 1.5); for (let i = 0; i <= n; i++) { const u = lerp(0.04, q.len - 0.04, i / n); slab(g, q, u - 0.03, Y1, u + 0.03, Y2, 0, 0.12, 'tb'); } slab(g, q, 0, Y1, q.len, Y1 + 0.12, 0, 0.14, 'lrb'); slab(g, q, 0, 8.9, q.len, 8.97, 0, 0.1, 'lr'); }
  const rails: [Face, number, number][] = [[k, 37, k.len - 0.1], [j, 0.1, 15]]; for (const [q, a, b] of rails) { const n = Math.round((b - a) / 1.5); g.use(GL.rail); g.quad2(q.p(a, Y1 + 0.06, -0.14), q.p(b, Y1 + 0.06, -0.14), q.p(b, Y1 + 1.08, -0.14), q.p(a, Y1 + 1.08, -0.14)); g.use(STEEL); slab(g, q, a, Y1 + 1.06, b, Y1 + 1.11, -0.17, -0.11, ''); for (let i = 0; i <= n; i++) { const u = lerp(a, b, i / n); slab(g, q, u - 0.02, Y1, u + 0.02, Y1 + 1.06, -0.17, -0.12, 'tb'); } }
  // bills on leaning boards under the canopy, hung from rods
  for (const [u, roll, a, b, t] of [[door - 3.4, 0.3, 'red', 'ink', ['METROPOLIS']], [door + 2.9, -0.36, 'sea', 'ochre', ['SAFETY', 'LAST']]] as const) { const p = new Geo(), q = Face.from(-1.5, 0, 1.5, 0); bill(p, q, 0, -0.75, a, b, [...t], 3, 1.55); const c = glass.p(u, 3.72, 2.1); p.use(STEEL); slab(p, q, 0, -0.8, 3, 0.85, -0.12, 0, ''); g.append(p, m4.mul(m4.translate(c[0], c[1], c[2]), m4.rotZ(roll))); g.use(STEEL); for (const s of [-0.8, 0.8]) { const r = glass.p(u + s, 0, 2.04), y = 3.72 + Math.sin(roll) * s + 0.6; g.cylinder([r[0], y, r[2]], [r[0], Y0, r[2]], 0.035, 0.035, 8); } }
}

/** John Street: a fin of pale metal, then the precast wing with its slots; plain backs to the lane and to Widmer Street. */
function wings(g: Geo, hi: boolean): void {
  const f = F(XE, ZJ, XE, ZN), n = F(XE, ZN, XW, ZN), w = F(XW, ZN, XW, ZW), rnd = rng(77); g.use(ALU); slab(g, f, 0, Y1, 1.3, 25.6, -1, 0.75, 'b'); g.quad2(f.p(0, 25.6, 0.75), f.p(1.3, 25.6, 0.75), f.p(1.3, 27.4, -0.9), f.p(0, 27.4, -0.9));
  const slots = (q: Face, a: number, b: number, vs: number[], h: number): V2[][] => vs.flatMap((v) => { const s = a + rnd() * 2, m = lerp(a, b, 0.35 + rnd() * 0.3); return [rect(s, v, m, v + h), rect(m + 0.5, v, b - rnd() * 2, v + h)].filter((l) => l[1]![0] - l[0]![0] > 1.5 && l[1]![0] < q.len); });
  for (const [q, y0, a, b, vs, y1] of [[f, Y1, 2.2, f.len - 0.8, [8.2, 11, 13.8, 16.6, 19.4, 22.2, 25], Y6], [n, 0.1, 1.5, 88, [12.5, 16.5, 20.5], 26.5], [w, 0.1, 1.5, 42, [6.5, 12.5, 18.5], 21]] as [Face, number, number, number, number[], number][]) {
    const ls = slots(q, a, b, vs, 0.62); g.use(SAND); sheet(g, q, rect(0, y0, q.len, y1), hi ? ls : []); for (const l of ls) { const [p, v] = l[0]!, e = l[1]![0]; if (!hi) { g.use(GL.dark); sheet(g, q, l, [], 0.03); continue; } g.use(SAND); reveal(g, q, l, 0, -0.3); const k = Math.max(1, Math.round((e - p) / 2.1)); for (let i = 0; i < k; i++) { g.use(litGlass(rnd())); sheet(g, q, rect(lerp(p, e, i / k), v, lerp(p, e, (i + 1) / k), v + 0.62), [], -0.3); g.use(DARK); if (i) slab(g, q, lerp(p, e, i / k) - 0.03, v, lerp(p, e, i / k) + 0.03, v + 0.62, -0.3, -0.22, 'tb'); } }
    if (!hi) continue; g.use(GROOVE); const strip = (v: number): void => { g.quad(q.p(0, v, 0.006), q.p(q.len, v, 0.006), q.p(q.len, v + 0.035, 0.006), q.p(0, v + 0.035, 0.006)); }; for (const v of vs) { strip(v - 0.75); strip(v + 1.35); } for (let u = 6; u < q.len - 2; u += 6) for (const [i, v] of vs.entries()) g.quad(q.p(u - 0.017, i ? vs[i - 1]! + 1.35 : y0, 0.006), q.p(u + 0.017, i ? vs[i - 1]! + 1.35 : y0, 0.006), q.p(u + 0.017, v - 0.75, 0.006), q.p(u - 0.017, v - 0.75, 0.006));
  }
  g.use(GREY); sweep(g, R(XE, ZJ, XE, ZN, -701.4, ZN), false, [[0.02, Y6 - 0.3], [0.12, Y6 - 0.3], [0.12, Y6 + 0.05], [-0.3, Y6 + 0.05]], 0, false); sweep(g, R(-740.5, ZN, XW, ZN, XW, ZW - 2), false, [[0.02, 20.9], [0.1, 20.9], [0.1, 21.05], [0.02, 21.05]], 0, false);
  if (!hi) return; const door = (q: Face, u: number, wd: number, h: number): void => { g.use(wd > 3 ? L.panelGrey : INKS.ink); slab(g, q, u, 0.12, u + wd, h, 0, 0.07, 'b'); g.use(DARK); slab(g, q, u - 0.12, h, u + wd + 0.12, h + 0.16, 0, 0.15); if (wd > 3) { g.use(SEAM); for (let v = 0.7; v < h - 0.2; v += 0.55) g.quad(q.p(u, v, 0.076), q.p(u + wd, v, 0.076), q.p(u + wd, v + 0.03, 0.076), q.p(u, v + 0.03, 0.076)); } }; door(n, 52, 3.8, 4.4); door(n, 57.5, 3.8, 4.4); door(n, 66, 1.9, 2.3); door(n, 84, 1.9, 2.3); door(w, 8, 1.9, 2.3); door(w, 30, 1.9, 2.3);
}

/** Stepped roof that climbs away from King Street, a louvred house behind it. */
function roofs(g: Geo, hi: boolean): void {
  const n = hi ? 24 : 6, x0 = -784, x1 = -751, z0 = -175.5, z1 = -199.5, a = 23.4, b = 33.2, P = (x: number, y: number, z: number): [number, number, number] => [x - OX, y, z - OZ]; g.use(ROOF); g.cap(R(XW, ZN, XW, ZW, XS, ZW, XS, ZU, -724, ZU, -724, ZN), a - 0.02); g.cap(R(-724, ZN, -724, ZJ, XE, ZJ, XE, ZN), Y6 - 0.02);
  g.use(M.concreteWhite); for (let i = 0; i < n; i++) { const p = lerp(z0, z1, i / n), q = lerp(z0, z1, (i + 1) / n), y = lerp(a, b, i / n), v = lerp(a, b, (i + 1) / n), l = lerp(x0 + 5, x0, i / n), r = lerp(x1 - 5, x1, i / n), l2 = lerp(x0 + 5, x0, (i + 1) / n), r2 = lerp(x1 - 5, x1, (i + 1) / n); g.quad(P(l, y, p), P(r, y, p), P(r, v, p), P(l, v, p)); g.quad(P(l, v, p), P(r, v, p), P(r2, v, q), P(l2, v, q)); g.quad(P(r, a, p), P(r2, a, q), P(r2, v, q), P(r, v, p)); g.quad(P(l2, a, q), P(l, a, p), P(l, v, p), P(l2, v, q)); }
  g.use(GREY); const house = R(-784, -210.8, -784, z1, -751, z1, -751, -210.8); g.extrude(house, a, b + 0.02, { top: true, bottom: false, topMat: ROOF }); if (!hi) return; g.use(SEAM); for (const q of [F(-751, -210.8, -784, -210.8), F(-784, -210.8, -784, z1), F(-751, z1, -751, -210.8)]) for (let v = a + 0.6; v < b - 0.4; v += 0.42) g.quad(q.p(0.3, v, 0.012), q.p(q.len - 0.3, v, 0.012), q.p(q.len - 0.3, v + 0.16, 0.012), q.p(0.3, v + 0.16, 0.012));
}

function build(hi: boolean): Geo { const g = new Geo(); king(g, hi); street(g, hi); wings(g, hi); roofs(g, hi); return clean(g); }

export const tiffLightbox: LandmarkDef = {
  id: 'tiff-lightbox', name: 'TIFF Lightbox', blurb: 'Five cinemas, galleries and a library of film, home of the Toronto International Film Festival since 2010. The stepped roof quotes the house in Capri where Godard shot Contempt.', x: OX, z: OZ, yaw: 0,
  clear: ([[-757.8, -185.6], [-748.3, -172], [-744.5, -204.8], [-765.9, -194.1]] as const).map(([x, z]) => [x - 0.6, z - 0.6, x - 0.6, z + 0.6, x + 0.6, z + 0.6, x + 0.6, z - 0.6]), view: lookFrom(-686, -152, -712, -170),
  build() {
    const glass = F(XS, ZG, TIFF.x0, ZG), lights: PropLight[] = [5, 14, 21.7, 30].map((u) => ({ pos: glass.p(u, Y0 - 0.1, 3.2), color: [1, 0.88, 0.74], intensity: 26, range: 11, dir: [0, -1, 0], cone: 1.45 })); lights.push({ pos: [-712 - OX, Y0 - 0.1, -169.8 - OZ], color: [1, 0.86, 0.7], intensity: 26, range: 12, dir: [0, -1, 0], cone: 1.45 }, { pos: glass.p(18, Y0 - 0.3, 5.4), color: [1, 0.35, 0.75], intensity: 20, range: 9, dir: [0, -1, 0], cone: 1.4 });
    for (const x of [-750, -728, -708]) lights.push({ pos: [x - OX, Y1 + 0.3, ZC - 0.6 - OZ], color: [0.85, 0.92, 1], intensity: 170, range: 22, dir: [0, 0.97, -0.24], cone: 1 });
    const cols = [-753.4, -746, -738.8, -731.2, -723.8, -716.4, -709, -700.2].map((x) => [x - 0.5, -170.1, x - 0.5, -169.1, x + 0.5, -169.1, x + 0.5, -170.1]);
    return { geo: build(true), far: build(false), lights, solid: [[XW, ZN, XW, ZW, XS, ZW, XS, ZN], [XS, ZN, XS, ZG, TIFF.x0, ZG, TIFF.x0, ZN], ...cols] };
  },
};
