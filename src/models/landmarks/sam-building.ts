/**
 * 277 Victoria Street, the olive-grey office block on the north-east corner that carries the restored neon records of Sam the Record Man on its
 * roof, and the fenced lot south of it. The ground floor with its front is in square-plan.ts.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Face, TAU, beam, clean, lookFrom, rail, rect, reveal, sheet, shift, slab, sweep } from './kit.ts';
import { FacadeStyle, PANES, rec } from './facade.ts';
import { L, M, litGlass } from './mats.ts';
import { FRAME, INK, box, fit, lit, name, paint } from './signage.ts';
import type { LandmarkDef } from './types.ts';

const OX = 434, OZ = -977, W = (r: readonly number[]): number[] => shift([...r], -OX, -OZ), face = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const WALL = defineMaterial('lm.sam.wall', { color: [0.5, 0.49, 0.43], rough: 0.86, tex: 'concrete' }), JOINT = defineMaterial('lm.sam.joint', { color: [0.33, 0.325, 0.29], rough: 0.9 }), BARS = paint('sam.red', [0.34, 0.045, 0.05], 0.55), BACKING = paint('sam.back', [0.06, 0.06, 0.065], 0.7), HOARD = paint('sam.hoarding', [0.1, 0.2, 0.17], 0.75), GRAVEL = defineMaterial('lm.sam.gravel', { color: [0.5, 0.46, 0.4], rough: 0.97, tex: 'ballast' });
const tube = (n: string, color: [number, number, number], glow: [number, number, number], emit: number) => defineMaterial(`lm.sam.${n}`, { color, rough: 0.35, emissive: glow, emit, channel: Emit.Neon, noSnow: true });
/** Grooves of the records, the rim, the label with its red writing, the bulb letters. */
const GROOVE = tube('groove', [0.62, 0.64, 0.66], [0.72, 0.85, 1], 3), RIM = tube('rim', [0.6, 0.2, 0.18], [1, 0.12, 0.08], 5), LABEL = lit('sam.label', [0.85, 0.85, 0.83], 0.9, [1, 0.95, 0.85]), BULBS = lit('sam.bulbs', [0.74, 0.55, 0.46], 4.2, [1, 0.72, 0.36]), RED = tube('red', [0.7, 0.07, 0.08], [1, 0.08, 0.06], 5);

const Y0 = 5.1, ROOF = 40.9, F = face(416.5, -992.6, 416.5, -963.4), S = face(416.5, -963.4, 451.2, -963.4);
/** Windows of the west front: [u0, u1, panes]; ten rows of panes over five storeys, a strip, two storeys below it. */
const TALL: [number, number, number][] = [[1.2, 9.17, 7], [10.17, 13.45, 3], [15.5, 18.8, 3], [19.75, 27.8, 7]], STRIP: [number, number, number][] = [[1.2, 9.17, 7], [10.17, 18.8, 8], [19.75, 27.8, 7]], LOW: [number, number, number][] = [[1.2, 4.66, 3], [5.5, 9.17, 3], [10.17, 13.45, 3], [15.5, 18.8, 3], [19.75, 23.3, 3], [24.4, 27.8, 3]];
const ROWS: [readonly [number, number, number][], number, number, number][] = [[TALL, 20.2, 38.9, 10], [STRIP, 16.5, 18.7, 1], [LOW, 7.9, 15.7, 4]];
/** Window strips and small windows of the south side. */
const SOUTH: [number, number][] = [[6, 9.05], [10.6, 13.7], [15.2, 18.3], [19.8, 22.9], [24.4, 27.5]], SMALL = [6.6, 10.2, 14, 17.7];

/** Wall with its openings; white glazing bars in front of the glass, which the facade record behind brings with its rooms. */
function front(g: Geo, hi: boolean): void {
  const holes = ROWS.flatMap(([bays, v0, v1]) => bays.map(([a, b]) => rect(a, v0, b, v1))); g.use(WALL); sheet(g, F, rect(0, Y0, F.len, ROOF), holes, 0); if (hi) for (const h of holes) reveal(g, F, h, 0, -0.26);
  if (hi) { for (const [bays, v0, v1, rows] of ROWS) for (const [a, b, n] of bays) { g.use(L.frameWhite); slab(g, F, a - 0.02, v1, b + 0.02, v1 + 0.16, 0, 0.07); const t = 0.03; for (let i = 0; i <= n; i++) { const u = Math.min(b - t, Math.max(a + t, a + ((b - a) * i) / n)); slab(g, F, u - t, v0, u + t, v1, -0.22, -0.13, 'tb'); } const first = rows === 10 ? 1 : (v1 - v0) / rows, step = rows === 10 ? (v1 - v0 - 1) / 9 : (v1 - v0) / rows; for (let j = 0; j <= rows; j++) { const v = j === 0 ? v1 - t : j === rows ? v0 + t : v1 - first - (j - 1) * step; slab(g, F, a, v - t, b, v + t, -0.22, -0.14, 'lr'); } }
    g.use(JOINT); for (const v of [19.7, 16, 11.8]) for (const f of [F, S]) g.quad(f.p(0, v - 0.02, 0.004), f.p(f.len, v - 0.02, 0.004), f.p(f.len, v + 0.02, 0.004), f.p(0, v + 0.02, 0.004)); for (const u of [14.5]) for (let v = 20; v < 40; v += 3.9) g.quad(F.p(u - 1, v - 0.015, 0.004), F.p(u + 1, v - 0.015, 0.004), F.p(u + 1, v + 0.015, 0.004), F.p(u - 1, v + 0.015, 0.004)); }
  // cornice line under the five upper storeys, coping, the raised middle of the parapet
  g.use(WALL); const corner = W([416.5, -992.6, 416.5, -963.4, 451.2, -963.4]); sweep(g, corner, false, [[0, 19.05], [0.14, 19.12], [0.14, 19.42], [0, 19.5]], 0, true); slab(g, F, 9.1, ROOF, 20, 42, -0.35, 0); sweep(g, corner, false, [[0, ROOF - 0.32], [0.12, ROOF - 0.26], [0.12, ROOF], [-0.4, ROOF]], 0, true);
}
function south(g: Geo, hi: boolean): void {
  const tall = SOUTH.map(([a, b]) => rect(a, 20.2, b, 38.9)), small = SMALL.flatMap((v) => SOUTH.map(([a]) => rect(a + 0.5, v - 0.85, a + 2.5, v + 0.85))); g.use(WALL); sheet(g, S, rect(0, Y0, S.len, ROOF), [...tall, ...small], 0);
  if (hi) for (const h of [...tall, ...small]) reveal(g, S, h, 0, -0.26); small.forEach((h, i) => { const [a, v0] = h[0]!, [b, v1] = h[2]!; g.use(litGlass(((i * 37) % 23) / 23)); sheet(g, S, h, [], -0.24); if (!hi) return; g.use(L.frameWhite); slab(g, S, (a + b) / 2 - 0.03, v0, (a + b) / 2 + 0.03, v1, -0.24, -0.16, 'tb'); slab(g, S, a, v0, b, v0 + 0.06, -0.24, -0.16, 'lr'); slab(g, S, a, v1 - 0.06, b, v1, -0.24, -0.16, 'lr'); });
  if (!hi) return; g.use(L.frameWhite); for (const [a, b] of SOUTH) { for (let i = 0; i <= 3; i++) { const u = Math.min(b - 0.03, Math.max(a + 0.03, a + ((b - a) * i) / 3)); slab(g, S, u - 0.03, 20.2, u + 0.03, 38.9, -0.22, -0.13, 'tb'); } for (let v = 22.08; v < 38.5; v += 1.95) slab(g, S, a, v - 0.03, b, v + 0.03, -0.22, -0.14, 'lr'); }
}

/** Two records of neon on a red lattice, the name twice above them, the two white boards under the parapet. */
function sign(g: Geo, hi: boolean): void {
  const f = face(417.2, -980.2, 417.2, -965.8), len = f.len, y0 = 41.7, y1 = 48.85, c = 45.25; g.use(BARS); const n = hi ? 28 : 9; for (let i = 0; i <= n; i++) { const v = y0 + 0.1 + ((y1 - y0 - 0.2) * i) / n; beam(g, f.p(0, v, 0), f.p(len, v, 0), hi ? 0.1 : 0.26, 0.05, [0, 1, 0], false); }
  for (const u of [0.06, len / 2 - 0.14, len / 2 + 0.14, len - 0.06]) beam(g, f.p(u, y0 - 0.1, 0.05), f.p(u, y1, 0.05), 0.12, 0.14, [f.nx, 0, f.nz], false); g.use(M.galvanised); beam(g, f.p(-0.35, y1 + 0.06, 0), f.p(len + 0.35, y1 + 0.06, 0), 0.24, 0.2, [0, 1, 0]);
  g.use(BACKING); for (const u of [2.7, 4.6, 9.8, 11.7]) { beam(g, f.p(u, ROOF, -0.35), f.p(u, y1, -0.35), 0.16, 0.16, [f.nx, 0, f.nz], false); beam(g, f.p(u, y1 - 0.6, -0.4), f.p(u, ROOF - 0.2, -3.3), 0.13, 0.13, [0, 0, 1], false); if (hi) { beam(g, f.p(u, 44.6, -0.4), f.p(u, ROOF - 0.2, -3.3), 0.09, 0.09, [0, 0, 1], false); beam(g, f.p(u, 45, -0.4), f.p(u, 45, -1.75), 0.08, 0.08, [0, 1, 0], false); } }
  for (const uc of [3.65, len - 3.65]) { const seg = hi ? 40 : 14, ring = (r0: number, r1: number, d: number, back: boolean) => { for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, b = ((i + 1) / seg) * TAU, q = (r: number, t: number): V3 => f.p(uc + Math.cos(t) * r, c + Math.sin(t) * r, d); g.quad(q(r0, a), q(r1, a), q(r1, b), q(r0, b)); if (back) g.quad(q(r0, b), q(r1, b), q(r1, a), q(r0, a)); } };
    g.use(RIM); ring(3.3, hi ? 3.38 : 3.42, 0.2, hi); g.use(GROOVE); const k = hi ? 11 : 3; for (let i = 0; i < k; i++) { const r = 1.45 + (i * 1.72) / (k - 1); ring(r, r + (hi ? 0.055 : 0.2), 0.18, false); } g.use(LABEL); ring(0, 1.12, 0.16, hi); if (!hi) continue; g.use(RIM); ring(1.14, 1.2, 0.2, false); g.use(BACKING); for (const [du, dv] of [[1, 0], [0, 1]] as const) beam(g, f.p(uc - du * 3.3, c - dv * 3.3, 0.1), f.p(uc + du * 3.3, c + dv * 3.3, 0.1), 0.06, 0.06, [f.nx, 0, f.nz], false); fit(g, hi, f, 'black', 'SAM', uc - 0.75, uc + 0.75, c - 0.25, 0.5, RED, { d: 0.17, depth: 0.05, sx: 1.2 }); }
  // bulb letters
  for (const a of [1, 8.2]) ['S', 'A', 'M'].forEach((t, i) => { fit(g, hi, f, 'black', t, a + i * 2.05, a + i * 2.05 + 1.45, y1 + 0.22, 1.35, BULBS, { d: -0.12, depth: 0.24, side: BARS, sx: 1.5 }); if (hi) { g.use(M.galvanised); beam(g, f.p(a + i * 2.05 + 0.72, y1, -0.1), f.p(a + i * 2.05 + 0.72, y1 + 1, -0.14), 0.06, 0.06, [f.nx, 0, f.nz], false); } });
  for (const u of [11.6, 18.97]) { box(g, hi, F, u, 39.06, u + 7.25, 40.3, 0.02, 0.24, INK.white, FRAME, 0.05); if (!hi) { g.use(INK.red); g.quad(F.p(u + 1.8, 39.3, 0.25), F.p(u + 5.1, 39.3, 0.25), F.p(u + 5.1, 40.05, 0.25), F.p(u + 1.8, 40.05, 0.25)); continue; } fit(g, hi, F, 'black', 'SAM', u + 1.75, u + 5.15, 39.27, 0.82, INK.red, { d: 0.212, depth: 0.012, sx: 1.7 }); const o = { d: 0.212, depth: 0.008, center: true }; ['YES', 'THIS', 'IS'].forEach((t, i) => name(g, hi, F, 'sans', t, u + 1, 39.88 - i * 0.29, 0.21, INK.black, o)); ['THE', 'RECORD', 'MAN'].forEach((t, i) => name(g, hi, F, 'sans', t, u + 6.05, 39.88 - i * 0.29, 0.21, INK.black, o)); }
}

/** Roof: dish, machines, rail. South of the house a fenced lot with a cabin. */
function rest(g: Geo, hi: boolean): void {
  g.use(M.galvanised); g.box(428.6 - OX, 45, -981 - OZ, 2.4, 2, 6.2, 'y'); if (hi) { g.use(L.panelWhite); const c = P(446.6, 42.6, -966.2), ax: V3 = [-0.42, 0.62, 0.66], n = 14, u: V3 = [0.84, 0, 0.54], v: V3 = [-0.33, -0.78, 0.52], at = (r: number, a: number, d: number): V3 => [c[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r + ax[0] * d, c[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r + ax[1] * d, c[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r + ax[2] * d]; for (const [r0, d0, r1, d1] of [[0, 0, 0.7, 0.1], [0.7, 0.1, 1.3, 0.36]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; g.quad2(at(r0, a, d0), at(r1, a, d1), at(r1, b, d1), at(r0, b, d0)); } g.use(M.galvanised); beam(g, P(446.6, 41, -966.2), c, 0.16, 0.16, [0, 0, 1], false); for (const a of [0.5, 2.6, 4.7]) beam(g, at(1.25, a, 0.34), at(0, 0, 1.25), 0.04, 0.04, [0, 0, 1], false); }
  const lot = [418.5, -961.8, 451, -939.4, 451, -963.38, 418.5, -963.38]; g.use(GRAVEL); g.cap(W(lot), 0.172); const line = [418.5, -963.38, 418.5, -961.8, 451, -939.4, 451, -963.38]; for (let i = 0; i + 3 < line.length; i += 2) { const f = face(line[i]!, line[i + 1]!, line[i + 2]!, line[i + 3]!), k = Math.max(1, Math.round(f.len / 2.44)); g.use(HOARD); slab(g, f, 0, 0.16, f.len, 2.55, -0.05, 0.02, 'lr'); if (!hi) continue; g.use(FRAME); slab(g, f, 0, 2.55, f.len, 2.64, -0.07, 0.05); g.use(JOINT); for (let j = 1; j < k; j++) { const u = (f.len * j) / k; slab(g, f, u - 0.02, 0.17, u + 0.02, 2.54, 0.02, 0.03, 'tb'); beam(g, f.p(u, 2.3, -0.06), f.p(u, 0.18, -1.1), 0.09, 0.05, [0, 0, 1], false); } }
  g.use(L.panelWhite); g.box(443 - OX, 1.5, -956.6 - OZ, 6.06, 2.6, 2.44); if (hi) { g.use(L.panelGrey); for (let i = 0; i < 12; i++) g.box(443 - 2.8 + i * 0.5 - OX, 1.5, -955.35 - OZ, 0.12, 2.3, 0.05); g.use(M.galvanised); for (const x of [440.4, 445.6]) g.box(x - OX, 0.19, -956.6 - OZ, 0.3, 0.06, 2.3); rail(g, [P(420.5, 41.35, -964.2), P(450.4, 41.35, -964.2)], 0.7, { every: 2.5, metal: M.galvanised }); }
}

function records() {
  const wall: [number, number, number] = [134, 131, 117], glass: [number, number, number] = [44, 74, 104], o = { wall, glass, trim: [212, 214, 214] as [number, number, number], use: 0, tier: 1 as const, floorH: 3.9 }, bay = (f: Face, u0: number, u1: number, y0: number, y1: number, n: number, seed: number) => { const a = f.p(u0 - 0.05, 0, -0.25), b = f.p(u1 + 0.05, 0, -0.25), c = f.p(u1 + 0.05, 0, -0.4), d = f.p(u0 - 0.05, 0, -0.4), w = (p: V3): [number, number] => [p[0] + OX, p[2] + OZ]; return rec([...w(a), ...w(b), ...w(c), ...w(d)], y0 - 0.05, y1 + 0.05, FacadeStyle.GlassCurtain, { ...o, bayW: (u1 - u0) / n, seed, skin: PANES }); };
  return [
    rec([416.92, -992.6, 416.92, -963.82, 451.2, -963.82, 451.2, -976.7, 453.7, -976.7, 453.7, -982.4, 451.2, -982.4, 451.2, -992.6], Y0, 40.85, FacadeStyle.StoneGrid, { ...o, bayW: 5, seed: 12, tier: 0 }), rec([424.3, -985, 424.3, -969.3, 446.1, -969.3, 446.1, -977.3, 444.4, -977.3, 444.4, -985], 40.6, 44.2, FacadeStyle.Mechanical, { wall: [150, 148, 138], tier: 2, seed: 5 }),
    ...ROWS.flatMap(([bays, v0, v1], k) => bays.map(([a, b, n], i) => bay(F, a, b, v0, v1, n, 60 + k * 8 + i))), ...SOUTH.map(([a, b], i) => bay(S, a, b, 20.2, 38.9, 3, 90 + i)),
  ];
}
function build() {
  const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[hi, true], [lo, false]] as const) { front(g, h); south(g, h); sign(g, h); rest(g, h); }
  return { geo: clean(hi), far: clean(lo), buildings: records(), solid: [[418.5, -961.8, 451, -939.4, 451, -963.4, 418.5, -963.4]], lights: [{ pos: P(413.8, 45.2, -973), color: [1, 0.45, 0.3] as V3, intensity: 40, range: 16, dir: [1, 0, 0] as V3, cone: 1.4 }] };
}
export const samBuilding: LandmarkDef = {
  id: 'sam', name: '277 Victoria Street', blurb: 'Offices of the university and of Toronto Public Health. On the roof turn the neon records of Sam the Record Man, which hung on Yonge Street from 1969 and were restored in 2018.',
  x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(352, -938, 418, -974), build,
};
