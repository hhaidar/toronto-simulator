/**
 * Yorkville Branch of the Toronto Public Library, 22 Yorkville Avenue, 1907, by the City Architect Robert McCallum: the oldest of the libraries paid for by Andrew Carnegie that still stands, a small temple front of
 * four Tuscan columns between two wings of buff brick, up twelve steps from the pavement. Outline and heights follow OpenStreetMap and the City's survey, the front photographs; the east side
 * and the plain block at the back are a guess in the manner of the front (docs/credits/north-yorkville.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { CH } from './church-kit.ts';
import { dentils, joints, pediment } from './classic.ts';
import { arch, archivolt, beam, boss, clean, column, Face, hip, lookFrom, rect, reveal, ringRect, sheet, shift, slab, steps, sweep, text } from './kit.ts';
import { letters } from './letters.ts';
import { modillions } from './masonry.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = 205, OZ = -2818, S = CH.stone, BRICK = CH.buff;
const RUST = defineMaterial('lm.yl.frame', { color: [0.29, 0.13, 0.095], rough: 0.55 }), JOINT = defineMaterial('lm.yl.joint', { color: [0.36, 0.33, 0.27], rough: 0.95 }), HEDGE = defineMaterial('lm.yl.hedge', { color: [0.13, 0.2, 0.08], rough: 1, tex: 'grass' }), BLUE = defineMaterial('lm.yl.sign', { color: [0.03, 0.2, 0.72], rough: 0.4, emissive: [0.1, 0.3, 1], emit: 1.2, channel: Emit.Night });

/** Half the width of the front, depth of the main house and of the block behind it; half the width of the portico and how far it stands out. */
const W = 10.35, B = -14.9, BB = -37.8, PW = 3.55, PD = 1.6;
/** Pavement, water table, floor and heads of the columns, eave. */
const G = 0.15, TABLE = 1.62, FLOOR = 2.2, HEAD = 8.4, EAVE = 10.2;
const front = Face.from(-W, 0, W, 0), east = Face.from(W, 0, W, B), west = Face.from(-W, B, -W, 0);

/** Tall window with its stone frame, keystone, sill on two consoles and the sunk panel below. */
function tall(g: Geo, f: Face, c: number, hi: boolean): void {
  const w = 1.7, a = c - w / 2, b = c + w / 2, v0 = 3.75, v1 = 7.15, D = -0.3, q = rect(a, v0, b, v1); if (!hi) { g.use(S); slab(g, f, a - 0.35, v0 - 0.2, b + 0.35, v1 + 0.35, 0, 0.05, 'tb'); g.use(GL.warm); sheet(g, f, q, [], 0.07); return; }
  g.use(S); reveal(g, f, q, 0.07, D); g.use(GL.warm); sheet(g, f, q, [], D); for (const u of [a - 0.36, b]) { g.use(S); slab(g, f, u, v0, u + 0.36, v1 + 0.36, 0, 0.07, 'tb'); } slab(g, f, a, v1, b, v1 + 0.36, 0, 0.07, 'lrb'); slab(g, f, a - 0.42, v1 + 0.36, b + 0.42, v1 + 0.44, 0, 0.12);
  slab(g, f, c - 0.2, v1 - 0.02, c + 0.2, v1 + 0.85, 0.07, 0.24); slab(g, f, c - 0.27, v1 + 0.85, c + 0.27, v1 + 0.95, 0, 0.3); slab(g, f, a - 0.55, v0 - 0.2, b + 0.55, v0, 0, 0.28); for (const s of [-1, 1]) { const u = c + s * 1.08; slab(g, f, u - 0.13, v0 - 0.62, u + 0.13, v0 - 0.2, 0, 0.2, 't'); slab(g, f, u - 0.09, v0 - 0.8, u + 0.09, v0 - 0.62, 0, 0.12, 't'); }
  slab(g, f, a + 0.02, v0 - 0.92, b - 0.02, v0 - 0.3, 0, 0.03);
  g.use(RUST); for (const [p, r, s, t] of [[a, v0, a + 0.1, v1], [b - 0.1, v0, b, v1], [a, v1 - 0.1, b, v1], [a, 6.16, b, 6.32]] as const) slab(g, f, p, r, s, t, D, D + 0.14, p === a && s === b ? 'lr' : 'tb');
  g.use(L.frameWhite); for (const u of [a + 0.14, c, b - 0.14]) slab(g, f, u - 0.045, v0, u + 0.045, 6.16, D, D + 0.07, 'tb'); for (const v of [v0, 4.92, 6.07]) slab(g, f, a + 0.1, v, b - 0.1, v + 0.08, D, D + 0.06, 'lr'); for (const u of [c - 0.27, c + 0.27]) slab(g, f, u - 0.02, 6.32, u + 0.02, v1 - 0.1, D, D + 0.05, 'tb');
}
/** Ashlar foot, brick, stone frieze and bracketed cornice of one side of the main house. */
function side(g: Geo, f: Face, us: readonly number[], hi: boolean, door?: V2[]): void {
  const l = f.len, q = us.map((u) => rect(u - 0.85, 3.75, u + 0.85, 7.15)); g.use(S); sheet(g, f, rect(0, 0, l, TABLE), []); if (!door) { g.use(BRICK); sheet(g, f, rect(0, TABLE, l, 8.6), hi ? q : []); } else for (const [a, b, m] of [[0, W - PW, BRICK], [W - PW, W + PW, S], [W + PW, l, BRICK]] as const) { g.use(m); sheet(g, f, rect(a, TABLE, b, 8.6), hi ? (m === S ? [door] : q.filter((r) => r[0]![0] > a && r[1]![0] < b)) : []); }
  for (const u of us) tall(g, f, u, hi); g.use(S); sheet(g, f, rect(0, 8.6, l, EAVE)); if (!hi) return; const cut: [number, number][] = door ? [[0, W - PW], [W + PW, l]] : [[0, l]]; joints(g, f, cut, G, TABLE, 0.72, JOINT, { up: 1.45 }); // banded brick at the corners
  g.use(BRICK); for (const u of [0, l - 1.15]) for (let v = TABLE + 0.3; v < 8.3; v += 0.62) slab(g, f, u, v, u + 1.15, v + 0.54, 0, 0.07);
}
function portico(g: Geo, hi: boolean): void {
  const f = Face.from(-PW, PD, PW, PD), c = PW; g.use(S);
  // floor, the two blocks beside the steps, twelve steps, the lowest two running past the blocks
  const r = (FLOOR - G) / 12, t = 0.29; for (const q of [Face.from(-PW, 0, -PW, PD), Face.from(PW, PD, PW, 0)]) sheet(g, q, rect(0, 0, q.len, FLOOR)); g.quad([-PW, FLOOR, PD], [PW, FLOOR, PD], [PW, FLOOR, 0], [-PW, FLOOR, 0]);
  for (const s of [-1, 1]) { const x = s * 2.88; g.box(x, FLOOR / 2, PD + 1.4, 1.42, FLOOR, 2.8, 'zyY'); g.box(x, FLOOR + 0.07, PD + 1.4, 1.62, 0.2, 2.96); if (hi) { g.box(x, 0.45, PD + 1.4, 1.56, 0.6, 2.94, 'y'); boss(g, Face.from(x - 0.71, PD + 2.8, x + 0.71, PD + 2.8), rect(0.2, 0.95, 1.22, 1.95), 0, 0.03); } }
  g.use(M.concrete); if (hi) { steps(g, f, c - 3.75, c + 3.75, G, 2, r, t, t * 10); steps(g, f, c - 2.17, c + 2.17, G + r * 2, 10, r, t, 0, false); } else { g.quad(f.p(c - 2.17, G, 12 * t), f.p(c + 2.17, G, 12 * t), f.p(c + 2.17, FLOOR, 0), f.p(c - 2.17, FLOOR, 0)); }
  if (hi) { g.use(L.panelGrey); for (const s of [-1.55, 1.55]) g.tube([[s, FLOOR, PD - 0.15], [s, FLOOR + 0.95, PD - 0.15], [s, FLOOR + 0.92, PD], [s, G + r * 2 + 0.95, PD + t * 9.6], [s, G + r * 2, PD + t * 9.9]], 0.026, 5); }
  // columns, and pilasters behind them
  for (const x of [-2.95, -1.92, 1.92, 2.95]) { g.use(S); column(g, x, 1.06, FLOOR, HEAD, 0.385, { segs: hi ? 16 : 6, capital: 'tuscan', lo: !hi, taper: 0.86, plinth: 1.28 }); if (hi) slab(g, front, W + x - 0.36, FLOOR, W + x + 0.36, HEAD, 0, 0.12, 'tb'); }
  // entablature: a wide panel with the name over a row of dentils
  const e = Face.from(-PW, PD - 0.02, PW, PD - 0.02), ring = [-PW, 0, -PW, PD - 0.02, PW, PD - 0.02, PW, 0]; g.use(S); sweep(g, ring, false, [[0, HEAD], [0, HEAD + 0.34], [0.05, HEAD + 0.36], [0.05, HEAD + 0.44], [0, HEAD + 0.46], [0, EAVE]], 0, false); g.quad([-PW, HEAD, 0], [PW, HEAD, 0], [PW, HEAD, PD - 0.02], [-PW, HEAD, PD - 0.02]);
  if (hi) { slab(g, e, c - 2.05, HEAD + 0.62, c + 2.05, HEAD + 1.44, 0, 0.12); g.use(S); dentils(g, e, c - 1.6, c + 1.6, HEAD + 0.5, 0.12, 0.16, 0.13); text(g, e, 'PVBLIC LIBRARY', c, HEAD + 0.82, 0.4, { weight: 0.14, track: 0.14, sx: 0.86, center: true, d: 0.12, depth: 0.035, face: CH.soot, side: CH.soot }); }
  pediment(g, e, 0, 2 * PW, EAVE + 0.1, 2.05, 5.4, { stone: S, field: S, roof: CH.slate }, { t: 0.5, proj: 0.62, lo: !hi, set: 0.1 }); if (hi) { g.use(S); boss(g, e, [[c - 2.3, EAVE + 0.3], [c + 2.3, EAVE + 0.3], [c, EAVE + 1.62]], -0.1, 0.02); const k = 2.05 / PW; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const u = c + s * (0.35 + i * 0.52), v = EAVE + 2.12 - Math.abs(u - c) * k; slab(g, e, u - 0.1, v - 0.46, u + 0.1, v - 0.2, -0.1, 0.36, 't'); } }
}
/** Doorway behind the columns: a round arch, the panes in its head over a carved lintel, two leaves of oak. */
const ARCH = arch(W - 1.05, FLOOR, W + 1.05, 5.92, 1.05, 12);
function doorway(g: Geo, hi: boolean): void {
  const f = front, D = -0.45, a = W - 1.05, b = W + 1.05; if (!hi) { g.use(GL.warm); sheet(g, f, arch(a, FLOOR, b, 5.92, 1.05, 4), [], 0.03); return; }
  g.use(S); reveal(g, f, ARCH, 0, D, true); archivolt(g, f, W, 5.92, 1.05, 0.2, 0.05, 12, FLOOR, true); archivolt(g, f, W, 5.92, 1.25, 0.24, 0.12, 12, FLOOR, true); slab(g, f, W - 0.2, 6.9, W + 0.2, 7.65, 0.12, 0.34); slab(g, f, W - 1.15, 7.72, W + 1.15, 8.2, 0, 0.06); g.quad(f.p(a, FLOOR, 0), f.p(b, FLOOR, 0), f.p(b, FLOOR, D), f.p(a, FLOOR, D));
  g.use(GL.lobby); sheet(g, f, [[a, 5.62], [b, 5.62], ...ARCH.slice(2)], [], D); g.use(S); slab(g, f, a, 5.02, b, 5.62, D, D + 0.2, 'lr'); dentils(g, f, a + 0.1, b - 0.1, 5.2, 0.22, D + 0.24, 0.3); letters(g, f, 'roman', 'YORKVILLE', W, 6.2, 0.2, { center: true, d: D + 0.012, face: L.brass, tol: 0.02, track: 0.06 });
  g.use(RUST); slab(g, f, a, 4.72, b, 5.02, D, D + 0.1, 'lr'); for (const u of [a, b - 0.16]) slab(g, f, u, FLOOR, u + 0.16, 4.72, D, D + 0.1, 'tb'); for (const s of [0, 1]) { const u0 = s ? W + 0.01 : a + 0.16, u1 = s ? b - 0.16 : W - 0.01, q = rect(u0 + 0.17, FLOOR + 0.95, u1 - 0.17, 4.5); g.use(CH.oak); sheet(g, f, rect(u0, FLOOR, u1, 4.72), [q], D + 0.05); reveal(g, f, q, D + 0.05, D + 0.01); g.use(GL.lobby); sheet(g, f, q, [], D + 0.01); g.use(CH.oak); boss(g, f, rect(u0 + 0.17, FLOOR + 0.2, u1 - 0.17, FLOOR + 0.78), D + 0.05, D + 0.08); g.use(L.brass); const p = s ? u0 + 0.08 : u1 - 0.08; slab(g, f, p - 0.025, 3.1, p + 0.025, 3.7, D + 0.05, D + 0.11); }
}
/** Beds with a clipped hedge behind a low wall, and the sign of the library in the one on the east. */
const BEDS = [ringRect(-W, 1.7, -4, 4.7), ringRect(4, 1.7, W, 4.7)];
function garden(g: Geo): void {
  for (const r of BEDS) { g.use(CH.grey); sweep(g, r, true, [[0, 0], [0, 0.5], [-0.3, 0.5], [-0.3, 0.3]]); g.use(M.soil); g.cap(ringRect(r[0]! + 0.3, r[1]! + 0.3, r[4]! - 0.3, r[3]! - 0.3), 0.4); g.use(HEDGE); const x0 = r[0]! + 0.45, x1 = r[4]! - 0.45, n = 9; for (const [z0, z1, h] of [[2.1, 2.9, 1.15], [3.35, 4.25, 0.9]] as const) { const p = (i: number, k: number): V3 => { const w = 0.06 * Math.sin(i * 2.7 + k), x = x0 + ((x1 - x0) * i) / n; return k === 0 ? [x, 0.4, z1 + w] : k === 1 ? [x, h + w, z1 + w] : k === 2 ? [x, h + w, z0 - w] : [x, 0.4, z0 - w]; }; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) g.quad(p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1)); g.quad(p(0, 3), p(0, 0), p(0, 1), p(0, 2)); g.quad(p(n, 0), p(n, 3), p(n, 2), p(n, 1)); } }
  const x = 7.35, z = 4.95; g.use(L.frameDark); g.box(x, 1.2, z, 1.02, 2.1, 0.22, 'y'); for (const f of [Face.from(x - 0.51, z + 0.11, x + 0.51, z + 0.11), Face.from(x + 0.51, z - 0.11, x - 0.51, z - 0.11)]) { g.use(BLUE); sheet(g, f, rect(0.06, 0.62, 0.76, 2.2), [], 0.012); letters(g, f, 'sans', 'tpl:', 0.13, 1.82, 0.27, { d: 0.02, face: L.letterWhite, tol: 0.02 }); letters(g, f, 'sans', 'toronto', 0.13, 1.62, 0.085, { d: 0.02, face: L.letterWhite, tol: 0.04 }); letters(g, f, 'sans', 'public library', 0.13, 1.49, 0.085, { d: 0.02, face: L.letterWhite, tol: 0.04 }); }
}
function build(hi: boolean): Geo {
  const g = new Geo(), ring = ringRect(-W, B, W, 0); side(g, front, [2.2, 5.6, 15.1, 18.5], hi, ARCH); side(g, east, [2.6, 6, 9.4, 12.6], hi); side(g, west, [], hi); g.use(BRICK); const back = Face.from(W, B, -W, B); sheet(g, back, rect(0, 7, back.len, EAVE)); doorway(g, hi); portico(g, hi);
  // mouldings run round the house and stop at the portico; cornice, hipped roof with its low deck
  const low = [-PW, 0, -W, 0, -W, B, W, B, W, 0, PW, 0].reduce<number[]>((o, v, i, a) => (i % 2 ? o : [a[i]!, a[i + 1]!, ...o]), []); g.use(S); if (hi) { sweep(g, low, false, [[0, TABLE - 0.12], [0.16, TABLE - 0.08], [0.16, TABLE + 0.06], [0, TABLE + 0.2]]); sweep(g, low, false, [[0, 8.55], [0.1, 8.6], [0.16, 8.78], [0, 8.82]]); modillions(g, low, false, 9.78, 0, 0.5, 0.18, 0.2, 0.62); }
  const crown: V2[] = hi ? [[0, 9.62], [0.1, 9.66], [0.1, 9.96], [0.62, 9.98], [0.62, 10.14], [0.78, 10.26], [0.78, 10.32], [0, 10.4]] : [[0, 9.7], [0.78, 10.1], [0.78, 10.32], [0, 10.4]]; sweep(g, low, false, crown); const po = [-PW, 0, -PW, PD - 0.02, PW, PD - 0.02, PW, 0]; sweep(g, po, false, crown.map(([d, y]): V2 => [d * 0.86, y])); if (hi) modillions(g, po, false, 9.78, 0, 0.44, 0.18, 0.2, 0.62);
  g.use(CH.slate); hip(g, -W - 0.76, B - 0.76, W + 0.76, 0.76, 10.33, 2.1, 0.44); g.use(L.panelGrey); g.box(0, 12.5, B / 2, 9.4, 0.5, 5, 'y');
  // the block behind
  g.use(BRICK); g.extrude(ringRect(-8.95, BB, 9.8, B + 0.02), 0, 7.56, { bottom: false, topMat: M.concrete }); for (const [f, n] of [[Face.from(9.8, B, 9.8, BB), 5], [Face.from(9.8, BB, -8.95, BB), 4]] as const) { g.use(S); slab(g, f, -0.05, 7.3, f.len + 0.05, 7.6, 0, 0.1); for (let i = 0; i < n; i++) { const u = ((i + 0.5) * f.len) / n; g.use(GL.warm); sheet(g, f, rect(u - 0.8, 2.6, u + 0.8, 5), [], 0.02); g.use(S); if (hi) { slab(g, f, u - 0.95, 2.4, u + 0.95, 2.6, 0, 0.12); slab(g, f, u - 0.95, 5, u + 0.95, 5.3, 0, 0.05); slab(g, f, u - 0.04, 2.6, u + 0.04, 5, 0.02, 0.06, 'tb'); } } }
  if (hi) garden(g); return clean(g);
}

export const yorkvilleLibrary: LandmarkDef = {
  id: 'yorkville-library', name: 'Yorkville Library', blurb: 'Opened in 1907, the oldest house of the Toronto Public Library, paid for by Andrew Carnegie. The coat of arms of the village of Yorkville hangs on the fire station next door.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(194.5, -2833, 215.5, -2816), ringRect(195.9, -2856, 215, -2833.2)], view: lookFrom(207, -2799, 205, -2818),
  build() { return { geo: build(true), far: build(false), lights: [{ pos: [0, 7.9, 0.6], color: [1, 0.82, 0.58], intensity: 26, range: 9, dir: [0, -1, 0], cone: 1.3 }], solid: [ringRect(-W, B, W, 0), ringRect(-8.95, BB, 9.8, B), ringRect(-3.6, 0, -2.17, 4.4), ringRect(2.17, 0, 3.6, 4.4), ...BEDS].map((r) => shift(r, OX, OZ)) }; },
};
