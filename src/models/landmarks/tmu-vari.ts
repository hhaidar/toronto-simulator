/**
 * George Vari Engineering and Computing Centre (Moriyama & Teshima, 2004) at Church and Gould Streets: three storeys of milky green glass hang over the pavement, in bays that lean out one after the
 * other; the front to Gould Street is folded. Plan and heights after the City's 3D massing model, the fronts after photographs (docs/credits/landmarks.md).
 */
import { Geo, v3, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { beam, clean, type Face, lookFrom, rect, sheet, slab, text } from './kit.ts';
import { hall } from './halls.ts';
import { GL, L } from './mats.ts';
import { curtain, leaves, site, windows } from './tmu-kit.ts';
import type { LandmarkDef } from './types.ts';

const { P, F, R } = site(629, -1038), MILK = defineMaterial('lm.vari.glass', { color: [0.27, 0.35, 0.325], rough: 0.09, coat: 1, noSnow: true, emissive: [1, 0.94, 0.82], emit: 0.5, channel: Emit.Interior }), BAND = defineMaterial('lm.vari.band', { color: [0.33, 0.42, 0.395], rough: 0.12, coat: 0.6, noSnow: true }), CREAM = defineMaterial('lm.vari.cream', { color: [0.63, 0.585, 0.48], rough: 0.9, tex: 'limestone' }), GRILLE = defineMaterial('lm.vari.grille', { color: [0.3, 0.3, 0.31], rough: 0.55, metal: 0.4 }), SLOT = defineMaterial('lm.vari.slot', { color: [0.1, 0.1, 0.105], rough: 0.7 }), BOARD = defineMaterial('lm.vari.board', { color: [0.012, 0.075, 0.36], rough: 0.4, coat: 0.4 }), POT = defineMaterial('lm.vari.pot', { color: [0.23, 0.13, 0.105], rough: 0.85 });
/** Roof, lower edge of the glass, heights of the panes of one storey. */
const T = 17.21, LOW = 4.2, STOREY = [0.55, 1.25, 1.25, 1.285] as const;

/** Four corners seen from outside: bottom left, bottom right, top right, top left. */ type Quad = readonly [V3, V3, V3, V3];
/** Leaning wall of glass: `n` panes wide, three storeys high; `dark` = the column that lets the look in, and it shifts by one from storey to storey if `shift`. */
function glazed(g: Geo, hi: boolean, q: Quad, n: number, dark: number, shift: number): void {
  const at = (s: number, t: number): V3 => v3.add(v3.scale(v3.add(v3.scale(q[0], 1 - s), v3.scale(q[1], s)), 1 - t), v3.scale(v3.add(v3.scale(q[3], 1 - s), v3.scale(q[2], s)), t)), rows: number[] = [0]; for (let k = 0; k < 3; k++) for (const h of STOREY) rows.push(rows[rows.length - 1]! + h); const H = rows[rows.length - 1]!, cell = (s0: number, s1: number, a: number, b: number): void => { g.quad(at(s0, a / H), at(s1, a / H), at(s1, b / H), at(s0, b / H)); };
  if (!hi) { g.use(MILK); cell(0, 1, 0, H); return; }
  for (let r = 0; r + 1 < rows.length; r++) { const k = Math.floor(r / 4), c = dark < 0 ? -1 : (((dark + shift * k) % n) + n) % n, side = r % 4 === 0 && dark >= 0 ? (c + (k % 2 ? 1 : n - 1)) % n : -1; let from = 0; for (let i = 0; i <= n; i++) { const own = i < n && (i === c || i === side); if (own || i === n) { if (i > from) { g.use(r % 4 === 0 ? BAND : MILK); cell(from / n, i / n, rows[r]!, rows[r + 1]!); } if (own) { g.use(r % 4 === 0 ? SLOT : r % 4 === 2 ? GL.cool : GL.dark); cell(i / n, (i + 1) / n, rows[r]!, rows[r + 1]!); } from = i + 1; } } }
  const m = v3.norm(v3.cross(v3.sub(q[1], q[0]), v3.sub(q[3], q[0]))), out = (p: V3): V3 => v3.add(p, v3.scale(m, 0.03)); g.use(L.alu); for (let i = 0; i <= n; i++) { const e = i === 0 || i === n; beam(g, out(at(i / n, 0)), out(at(i / n, 1)), e ? 0.14 : 0.05, e ? 0.16 : 0.07, m, false); } for (const [i, h] of rows.entries()) beam(g, out(at(0, h / H)), out(at(1, h / H)), i % 4 ? 0.035 : 0.06, 0.055, m, false);
}
/** Bays along Church Street from the corner to the south: how far the plane stands out below and above. */
const X = 612.95, STEP = 9.15, BAYS: readonly (readonly [number, number])[] = [[-0.35, 1.25], [0.1, 0.1], [0.1, 0.95], [0.1, 0.1], [0.1, 0.95], [0.1, 0.1], [0.1, 0.95], [0.1, 0.1], [0.1, 0.95], [0.1, 0.1], [0.1, 0.95], [0.1, 0.1], [0.1, 0.95], [0.1, 0.1], [0.1, 0.95]];
const Z0 = -1104.7, endOf = (i: number): number => (i === BAYS.length ? -971.95 : Z0 + i * STEP * (132.75 / (15 * 9.15)));
/** The folds of the front to Gould Street: x, z and lower edge, from the end of the glass in the east to the corner. */
const FOLD: readonly (readonly [number, number, number])[] = [[639.4, -1104.95, 4.2], [632.2, -1106.1, 3.62], [628.4, -1106.3, 3.5], [620.6, -1106.2, 4]];

function vari(hi: boolean): Geo {
  const g = new Geo(), top = (i: number): V3 => P(FOLD[i]![0], T, FOLD[i]![1]), foot = (i: number): V3 => P(FOLD[i]![0], FOLD[i]![2], FOLD[i]![1]), c0 = P(X + 0.35, LOW, Z0), c1 = P(X - 1.25, T, Z0);
  for (const [i, [a, b]] of BAYS.entries()) { const z0 = endOf(i), z1 = endOf(i + 1); glazed(g, hi, [P(X - a, LOW, z0), P(X - a, LOW, z1), P(X - b, T, z1), P(X - b, T, z0)], 6, i ? (i * 5) % 6 : 2, i % 2 ? 0 : -1);
    // the cheek where a bay stands out from the next one; roof and soffit out to the glass
    const n = BAYS[i + 1] ?? [-0.05, -0.05], A = P(X - a, LOW, z1), B = P(X - n[0], LOW, z1), C = P(X - n[1], T, z1), D = P(X - b, T, z1); g.use(L.panelGrey); g.quad(A, B, C, D); g.use(M.concrete); g.quad(P(X - b, T, z0), P(X - b, T, z1), P(X + 0.6, T, z1), P(X + 0.6, T, z0)); g.use(CREAM); g.quad(P(X - a, LOW, z1), P(X - a, LOW, z0), P(X + 2.3, LOW, z0), P(X + 2.3, LOW, z1)); }
  for (let i = 0; i < 4; i++) glazed(g, hi, i < 3 ? [foot(i), foot(i + 1), top(i + 1), top(i)] : [foot(3), c0, c1, top(3)], [6, 4, 7, 5][i]!, -1, 0);
  // roof, soffit of the folded front, its east cheek
  g.use(M.concrete); const flat = (a: V3, b: V3, c: V3, up: boolean): void => { const n = v3.cross(v3.sub(b, a), v3.sub(c, a)); if (n[1] > 0 === up) { const f = g.vertexCount; for (const p of [a, b, c]) g.v(p, v3.norm(n), p[0], p[2]); g.tri(f, f + 1, f + 2); } else { const f = g.vertexCount; for (const p of [a, c, b]) g.v(p, v3.norm(v3.scale(n, -1)), p[0], p[2]); g.tri(f, f + 1, f + 2); } };
  const line = [top(0), top(1), top(2), top(3), c1], back = P(639.4, T, Z0), low = [foot(0), foot(1), foot(2), foot(3), c0]; for (let i = 0; i < 4; i++) flat(line[i]!, line[i + 1]!, back, true); g.cap(R(X + 0.6, Z0, X + 0.6, -971.95, 645.93, -971.95, 645.93, Z0), T);
  g.use(CREAM); const wall = -1103.1; for (let i = 0; i < 4; i++) { const a = low[i]!, b = low[i + 1]!, a1: V3 = [a[0], LOW + 0.02, wall + 1038], b1: V3 = [b[0], LOW + 0.02, wall + 1038]; flat(a, b, b1, false); flat(a, b1, a1, false); } g.use(L.panelGrey); { const a = foot(0), b = top(0), e = P(639.4, LOW, wall), h = P(639.4, T, wall); g.quad(a, b, h, e); }
  // ground floor set back: glass between round posts along Church Street, the entrance at the corner, a plain wall with a ribbon of windows behind it
  const west = F(X + 2, wall, X + 2, -971.95), north = F(639.4, wall, X + 2, wall); curtain(g, hi, west, 0.05, LOW, 4.4, 3.1, 1.83, L.panelWhite, L.frameDark, () => hall('variW')); g.use(L.panelWhite); slab(g, west, 0, 3.55, west.len, 3.68, 0, 0.1, 'lr');
  windows(g, hi, north, { wall: CREAM, y0: 0.05, y1: LOW + 0.02, rows: [[1.7, 0.95]], w: 1.15, gap: 0.12, u0: 0, u1: 12.6, depth: 0.15 }); curtain(g, hi, north.sub(12.6, north.len), 0.05, LOW + 0.02, 4.4, 3.2, 1.6, CREAM, L.frameDark, () => hall('variN'));
  if (hi) { for (const [a, b, n] of [[13.8, 18.6, 5], [20.6, 24, 4]] as const) leaves(g, north.sub(a, b, 0.1, 0.09), 0, b - a, 2.55, n, L.panelGrey, L.alu); g.use(CREAM); slab(g, north, 19, 0.05, 20.2, LOW, 0, 0.6); }
  g.use(CREAM); for (let i = 0; i < 16; i++) { const z = i === 15 ? -972.4 : endOf(i) + (i ? 0 : 0.75); g.extrude(R(X + 0.35, z - 0.28, X + 0.35, z + 0.28, X + 0.9, z + 0.28, X + 0.9, z - 0.28), 0.05, LOW, { top: false, bottom: false }); }
  // the plain walls to the yard, plant on the roof behind grilles
  for (const f of [F(645.93, -971.95, 645.93, -1105.4), F(X + 2, -971.95, 645.93, -971.95), F(645.93, -1105.4, 639.4, -1105.4)]) windows(g, hi, f, { wall: CREAM, y0: 0.05, y1: T, rows: [[1.6, 1.4], [5.6, 1.7], [9.9, 1.7], [14, 1.7]], w: 1.75, gap: 0.14, depth: 0.16 }); g.use(CREAM); sheet(g, F(639.4, -1105.4, 639.4, wall), rect(0, 0.05, 2.3, T)); sheet(g, F(X + 0.05, -971.95, X + 2, -971.95), rect(0, LOW, 1.95, T)); g.use(M.concrete); g.cap(R(639.4, -1105.4, 639.4, Z0, 645.93, Z0, 645.93, -1105.4), T);
  for (const [x0, z0, x1, z1, y] of [[618.3, -1091.3, 639.7, -1068.2, 22.51], [620.7, -1062.3, 639.2, -1044.3, 20.51], [618.4, -1001.5, 639.7, -972.3, 22.51]] as const) for (const f of [F(x0, z0, x0, z1), F(x0, z1, x1, z1), F(x1, z1, x1, z0), F(x1, z0, x0, z0)]) { g.use(GRILLE); sheet(g, f, rect(0, T, f.len, y)); if (hi) { g.use(SLOT); for (let v = T + 0.25; v < y - 0.15; v += 0.3) sheet(g, f, rect(0, v, f.len, v + 0.12), [], 0.006); } if (f.nx < -0.5) { g.use(M.concrete); g.cap(R(x0, z0, x0, z1, x1, z1, x1, z0), y); } }
  // blue board at the corner, clay pots along the pavement
  const board = F(612.45, -1101.6, 612.45, -1100.4); g.use(BOARD); g.extrude(R(612.45, -1101.6, 612.45, -1100.4, 612.65, -1100.4, 612.65, -1101.6), 0.05, 3.5, { top: true, bottom: false }); if (hi) { for (const [i, t] of ['George Vari', 'Engineering and', 'Computing Centre'].entries()) text(g, board, t, 0.12, 2.75 - i * 0.2, 0.105, { weight: 0.15, depth: 0.012, face: L.letterWhite, side: L.letterWhite }); text(g, board, '245 Church Street', 0.12, 1.9, 0.08, { weight: 0.14, depth: 0.012, face: L.letterWhite, side: L.letterWhite }); }
  for (const z of POTS) { const p = P(612.25, 0, z); g.use(POT); g.lathe(p[0], p[2], [[0.4, 0.05], [0.52, 0.8], [0.56, 0.8], [0.56, 0.92], [0.46, 0.92], [0.46, 0.82]], hi ? 18 : 6); g.use(M.concrete); g.cap(Array.from({ length: 8 }, (_, i) => [p[0] + 0.47 * Math.cos((i * Math.PI) / 4), p[2] + 0.47 * Math.sin((i * Math.PI) / 4)]).flat(), 0.83); }
  return clean(g);
}
const POTS = [-1084.6, -1078.4, -1070.2, -1064, -1056, -1049.4] as const, at = (x: number, z: number, r: number): number[] => [x - r, z - r, x - r, z + r, x + r, z + r, x + r, z - r];
export const tmuVari: LandmarkDef = {
  id: 'tmu-vari', name: 'George Vari Engineering Centre', blurb: 'Computer science and engineering behind milky green glass. The bays along Church Street lean out over the pavement, the front to Gould Street is folded.', x: 629, z: -1038, yaw: 0,
  clear: [at(618.5, -1053.4, 0.8), at(629, -1079.8, 0.8), at(629.1, -986.5, 0.8), at(630, -1053.3, 0.8)], view: lookFrom(586, -1136, 616, -1090),
  build: () => ({ geo: vari(true), far: vari(false), solid: [[X + 1.9, -1103.2, X + 1.9, -971.95, 645.93, -971.95, 645.93, -1105.4, 639.4, -1105.4, 639.4, -1103.2], at(612.55, -1101, 0.6), ...POTS.map((z) => at(612.25, z, 0.5)), ...BAYS.map((_, i) => at(X + 0.62, endOf(i) + (i ? 0 : 0.75), 0.3))], lights: [{ pos: P(617, 3.9, -1105), color: [1, 0.9, 0.72], intensity: 40, range: 12, dir: [0, -1, 0], cone: 1.4 }] }),
};
