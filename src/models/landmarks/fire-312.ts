/**
 * Fire Station 312, 34 Yorkville Avenue: the fire hall of the village of Yorkville, yellow brick laid with red, rebuilt in 1889 round the hose tower of 1876. A slate spire with a
 * flared foot carries the clock; over the small door is the stone with the arms of the village, taken from its town hall after the fire of 1941. Outline and heights follow OpenStreetMap and the
 * City's survey, the front and the tower photographs; the back is a guess (docs/credits/north-yorkville.md). The clocks run with the city.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { bands, CH, coping, corbels, pierced, voussoirs, win, type Dress, type Win } from './church-kit.ts';
import { panelDoor } from './door-kit.ts';
import { flag } from './dress.ts';
import { arch, archivolt, beam, boss, circle, clean, Face, gableSlopes, hands, lookFrom, rect, reveal, ringRect, sheet, shift, skirt, slab, sweep, TAU } from './kit.ts';
import { letters } from './letters.ts';
import { lump } from './masonry.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = 184, OZ = -2818, BUFF = defineMaterial('lm.f312.buff', { color: [0.7, 0.57, 0.36], rough: 0.9, tex: 'brick_buff' }), RED = defineMaterial('lm.f312.red', { color: [0.5, 0.17, 0.115], rough: 0.88, tex: 'brick_red' }), ORANGE = defineMaterial('lm.f312.new', { color: [0.58, 0.33, 0.18], rough: 0.88, tex: 'brick_buff' });
const DOOR = defineMaterial('lm.f312.door', { color: [0.56, 0.05, 0.04], rough: 0.45 }), DIAL = defineMaterial('lm.f312.dial', { color: [0.86, 0.87, 0.84], rough: 0.35, emissive: [1, 0.94, 0.8], emit: 1.5, channel: Emit.Night, noSnow: true }), BLUE = defineMaterial('lm.f312.letters', { color: [0.03, 0.12, 0.4], rough: 0.4 });
const WHITE = L.frameWhite, S = CH.stone, T: Dress = { wall: BUFF, trim: RED, roof: CH.slate, metal: WHITE, frame: WHITE }, G = 0.15;

/** Tower: middle, half width. Foot of the spire, foot and head of the clock storey, tip. */
const TX = -6.8, TZ = -2.5, TW = 2.5, SP = 9.2, C0 = 16, C1 = 18.1, TIP = 19.8;
/** Hall: west and east wall, back, eave and ridge; the bay beside it with its front further back. */
const HW = -1.55, HE = 6, HB = -25.4, EAVE = 8.35, RIDGE = 12, BE = 10.3, BZ = -6.1, BH = 7.3;
const sash = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.5, glass: GL.warm, bars: 0, label: 0, depth: 0.22, head: 'none', ...o });
const square = (h: number): number[] => ringRect(TX - h, TZ - h, TX + h, TZ + h), sides = (h: number): Face[] => { const [a, b, c, d] = [TX - h, TZ - h, TX + h, TZ + h]; return [Face.from(a, d, c, d), Face.from(c, d, c, b), Face.from(c, b, a, b), Face.from(a, b, a, d)]; };

/** Lower wall with one opening under a flat arch, and the red roller door for the engines in it. */
function engine(g: Geo, f: Face, hi: boolean, top: number, c: number, w: number, h: number, wall: number): void {
  const a = c - w / 2, b = c + w / 2, vs = h - w * 0.1, q = arch(a, G, b, vs, w * 0.1, 6), D = -0.3; g.use(wall); sheet(g, f, rect(0, 0, f.len, top), hi ? [q] : []); if (!hi) { g.use(DOOR); sheet(g, f, q, [], 0.05); return; }
  g.use(RED); reveal(g, f, q, 0, D, true); for (const s of [0, 1]) for (let i = 0, v = G; v < vs - 0.2; i++, v += 0.36) { const u = s ? b : a - (i % 2 ? 0.24 : 0.36); slab(g, f, u, v, u + (i % 2 ? 0.24 : 0.36), Math.min(vs, v + 0.36), 0, 0.02 + 0.015 * (i % 2)); }
  const n = 11, p = (o: number, i: number): V2 => { const t = i / n - 0.5, R = (w * w / 4 + (w * 0.1) ** 2) / (w * 0.2), e = Math.asin(w / 2 / R) * 2 * t; return [c + Math.sin(e) * (R + o), h - R + Math.cos(e) * (R + o)]; }; for (let i = 0; i < n; i++) { g.use(i % 2 ? BUFF : RED); boss(g, f, [p(0, i), p(0, i + 1), p(0.44, i + 1), p(0.44, i)], 0, 0.035); }
  g.use(DOOR); sheet(g, f, q, [], D); panelDoor(g, f, a, b, G, vs, DOOR, DOOR, { d: D + 0.01, panes: 5, rows: 7 });
}
/** Arms of the village: beaver, barrel, brick mould, anvil, plane and the head of an ox, in one block of stone. */
function arms(g: Geo, f: Face, c: number, v: number): void {
  g.use(S); boss(g, f, [[c - 0.62, v - 0.4], [c - 0.45, v - 0.72], [c, v - 0.86], [c + 0.45, v - 0.72], [c + 0.62, v - 0.4], [c + 0.62, v + 0.42], [c + 0.4, v + 0.62], [c - 0.4, v + 0.62], [c - 0.62, v + 0.42]], 0, 0.12); boss(g, f, [[c - 0.42, v - 0.28], [c, v - 0.6], [c + 0.42, v - 0.28], [c + 0.42, v + 0.36], [c - 0.42, v + 0.36]], 0.12, 0.17);
  const chip = (q: V2[]): void => { boss(g, f, q.map(([x, y]): V2 => [c + x, v + y]), 0.17, 0.23); }; g.use(CH.soot); for (const [x, y] of [[-0.215, 0.18], [0.215, 0.18], [-0.2, -0.17], [0.2, -0.17]] as const) sheet(g, f, rect(c + x - 0.15, v + y - 0.14, c + x + 0.15, v + y + 0.14), [], 0.175);
  g.use(S); chip([[-0.3, 0.08], [-0.13, 0.08], [-0.1, 0.18], [-0.13, 0.28], [-0.3, 0.28], [-0.33, 0.18]]); chip([[0.1, 0.1], [0.33, 0.1], [0.33, 0.17], [0.2, 0.26], [0.1, 0.26]]); chip([[-0.32, -0.26], [-0.09, -0.26], [-0.09, -0.1], [-0.32, -0.1]]); chip([[0.13, -0.28], [0.28, -0.28], [0.24, -0.18], [0.33, -0.08], [0.08, -0.08], [0.17, -0.18]]); lump(g, f, c, v - 0.01, 0.17, 0.085, 0.13, 0.12); for (const e of [-1, 1]) beam(g, f.p(c, v + 0.1, 0.23), f.p(c + e * 0.14, v + 0.17, 0.23), 0.035); lump(g, f, c - 0.03, v + 0.72, 0.04, 0.3, 0.16, 0.13); lump(g, f, c + 0.27, v + 0.78, 0.04, 0.12, 0.1, 0.11); beam(g, f.p(c - 0.3, v + 0.66, 0.08), f.p(c - 0.62, v + 0.6, 0.08), 0.13, 0.05);
}
function dial(g: Geo, f: Face, hi: boolean): void {
  const m = f.len / 2, y = 17.32, r = 0.68; g.use(DIAL); sheet(g, f, circle(m, y, r, hi ? 28 : 10), [], 0.03); if (!hi) return; g.use(WHITE); boss(g, f, circle(m, y, r + 0.09, 28), 0, 0.07, [circle(m, y, r, 28)], true);
  g.use(CH.iron); const bar = (t: number, r0: number, r1: number, w0: number, w1: number, d: number): void => { const c = Math.sin(t), e = Math.cos(t), at = (p: number, w: number): V3 => f.p(m + c * p + e * w, y + e * p - c * w, d); g.quad(at(r0, -w0), at(r0, w0), at(r1, w1), at(r1, -w1)); };
  for (let i = 0; i < 12; i++) for (const o of i % 3 ? [-0.03, 0.03] : [-0.055, 0, 0.055]) bar((i / 12) * TAU + o, r - 0.19, r - 0.04, 0.011, 0.014, 0.045);
  hands(g, f, m, y, () => bar(0, -0.08, 0.36, 0.035, 0.012, 0.058), () => bar(0, -0.1, 0.56, 0.026, 0.01, 0.07));
}
function tower(g: Geo, hi: boolean): void {
  const F = sides(TW), l = 2 * TW, m = TW; F.forEach((f, i) => {
    if (i === 0 && hi) { // small door under a steep gable of striped brick
      const q: V2[] = [[m - 0.62, 0], [m + 0.62, 0], [m + 0.62, 2.35], [m, 3.15], [m - 0.62, 2.35]]; g.use(BUFF); sheet(g, f, rect(0, 0, l, 5.6), [q]); g.use(RED); reveal(g, f, q, 0, -0.3); g.use(DOOR); sheet(g, f, q, [], -0.3); for (const u of [m - 0.6, m - 0.04, m + 0.52]) slab(g, f, u, G, u + 0.08, 2.35, -0.3, -0.24, 'tb'); for (const v of [G, 1.1, 2.28]) slab(g, f, m - 0.6, v, m + 0.6, v + 0.1, -0.3, -0.25, 'lr'); g.use(GL.warm); for (const u of [m - 0.5, m + 0.06]) sheet(g, f, rect(u, 1.28, u + 0.44, 2.2), [], -0.28); g.use(L.brass); slab(g, f, m + 0.07, 1.02, m + 0.11, 1.3, -0.3, -0.2);
      for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { g.use(k % 2 ? BUFF : RED); const P = (o: number, t: number): V2 => [m + s * (0.62 + o) * (1 - t), 2.35 + (0.8 + o * 1.29) * t], q2 = [P(0, k / 7), P(0.4, k / 7), P(0.4, (k + 1) / 7), P(0, (k + 1) / 7)]; boss(g, f, s > 0 ? q2 : q2.reverse(), 0, 0.025); } g.use(M.concrete); slab(g, f, m - 0.95, 0.02, m + 0.95, G + 0.03, -0.3, 0.45); arms(g, f, m, 4.45);
    } else if (i === 1) pierced(g, f, hi, T, rect(0, 0, l, 5.6), [win(3.3, 1, 1.5, 3.4, { k: 1, glass: GL.warm, bars: 1, label: 0, depth: 0.2 })]); else { g.use(BUFF); sheet(g, f, rect(0, 0, l, 5.6)); }
    const w = [sash(m, 1.9, 6.05, 7.35, { lights: 2, head: 'foils' })]; pierced(g, f, hi, T, rect(0, 5.6, l, SP), w); g.use(CH.grey); slab(g, f, 0, 0, i === 0 ? m - 0.98 : l, 0.95, 0, 0.08, 'b'); if (i === 0) slab(g, f, m + 0.98, 0, l, 0.95, 0, 0.08, 'b'); if (!hi) { g.use(RED); slab(g, f, 0, 5.35, l, 5.7, 0, 0.05, 'lr'); return; }
    voussoirs(g, f, m, 1.9, 7.35, 0.5, 0.46, 7, RED, BUFF, 0.02); bands(g, f, RED, [[7.13, 7.35], [6.4, 6.5]], () => [0, l], w); g.use(RED); slab(g, f, 0, 5.36, l, 5.5, 0, 0.09, 'lr'); slab(g, f, 0, 5.66, l, 5.78, 0, 0.06, 'lr'); for (let k = 0; k < 17; k++) slab(g, f, 0.08 + k * 0.29, 5.5, 0.22 + k * 0.29, 5.66, 0, 0.07, 'tb'); if (i !== 0) slab(g, f, 0, 2.85, l, 3.02, 0, 0.03, 'lr'); else for (const [a, b] of [[0, m - 1.15], [m + 1.15, l]] as const) slab(g, f, a, 2.85, b, 3.02, 0, 0.03); corbels(g, f, 0, l, 8.95, 0.4, RED, { d: 0.14, h: 0.34 });
  });
  // spire with its flared foot, copper on the hips, a white dormer on every side
  const p: V2[] = hi ? [[2.95, SP - 0.02], [2.5, 9.7], [2.14, 10.5], [1.86, 11.7], [1.62, 13.2], [1.42, 14.8], [1.3, C0]] : [[2.95, SP - 0.02], [2.1, 10.6], [1.3, C0]]; g.use(CH.soot); g.cap(square(2.95), SP - 0.14, false); g.use(WHITE); for (const f of sides(2.95)) slab(g, f, 0, SP - 0.14, f.len, SP - 0.02, 0, 0, 'lrtb'); g.use(CH.slate); for (let i = 0; i + 1 < p.length; i++) skirt(g, square(p[i]![0]), p[i]![1], square(p[i + 1]![0]), p[i + 1]![1]);
  if (hi) { g.use(CH.copper); for (let i = 0; i + 1 < p.length; i++) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) beam(g, [TX + a * p[i]![0], p[i]![1] + 0.02, TZ + b * p[i]![0]], [TX + a * p[i + 1]![0], p[i + 1]![1] + 0.02, TZ + b * p[i + 1]![0]], 0.15, 0.1); }
  for (const f of sides(1.92)) { const c = f.len / 2, a = c - 0.5, b = c + 0.5, y0 = 11.75, y1 = 13; g.use(WHITE); slab(g, f, a, y0 - 0.1, b, y1, -0.42, 0.05, 't'); g.face3(f.p(a, y1, 0.05), f.p(b, y1, 0.05), f.p(c, 13.75, 0.05)); g.use(GL.warm); sheet(g, f, rect(a + 0.13, y0 + 0.1, b - 0.13, y1 - 0.05), [], 0.07); if (hi) { g.use(WHITE); slab(g, f, c - 0.03, y0 + 0.1, c + 0.03, y1 - 0.05, 0.07, 0.1, 'tb'); slab(g, f, a + 0.13, 12.35, b - 0.13, 12.4, 0.07, 0.1, 'lr'); } g.use(CH.slate); g.quad(f.p(a - 0.12, y1 - 0.12, -0.45), f.p(a - 0.12, y1 - 0.12, 0.16), f.p(c, 13.85, 0.16), f.p(c, 13.85, -0.66)); g.quad(f.p(b + 0.12, y1 - 0.12, 0.16), f.p(b + 0.12, y1 - 0.12, -0.45), f.p(c, 13.85, -0.66), f.p(c, 13.85, 0.16)); if (hi) { g.use(WHITE); for (const s of [-1, 1]) beam(g, f.p(c + s * 0.62, y1 - 0.2, 0.12), f.p(c, 13.77, 0.12), 0.08, 0.12, [0, 1, 0.01]); } }
  // white clock storey under a wide slated cap, weathervane
  g.use(WHITE); g.extrude(square(1.42), C0 - 0.05, C0 + 0.12); g.extrude(square(1.24), C0 + 0.12, C1, { top: false, bottom: false }); for (const f of sides(1.24)) dial(g, f, hi); if (hi) { for (const f of sides(1.36)) { g.use(WHITE); slab(g, f, 0, C0 + 0.44, f.len, C0 + 0.5, -0.06, 0); for (let i = 0; i < 9; i++) { const u = 0.02 + i * 0.297; beam(g, f.p(u, C0 + 0.12, -0.03), f.p(u + 0.3, C0 + 0.44, -0.03), 0.03, 0.03); beam(g, f.p(u + 0.3, C0 + 0.12, -0.03), f.p(u, C0 + 0.44, -0.03), 0.03, 0.03); } } }
  g.use(WHITE); g.extrude(square(1.62), C1, C1 + 0.16); g.use(CH.slate); skirt(g, square(1.7), C1 + 0.16, square(1.05), C1 + 0.62); skirt(g, square(1.05), C1 + 0.62, square(0.04), TIP); g.use(CH.iron); g.cylinder([TX, TIP - 0.1, TZ], [TX, 21.5, TZ], 0.035, 0.02, 5); if (hi) { g.ellipsoid([TX, TIP + 0.25, TZ], [0.12, 0.12, 0.12], 7, 5); g.box(TX, 20.7, TZ, 0.9, 0.04, 0.04); g.box(TX, 20.55, TZ, 0.04, 0.04, 0.7); const v: V3[] = [[TX - 0.5, 21.15, TZ], [TX + 0.55, 21.1, TZ], [TX + 0.55, 21.42, TZ]]; g.face3(v[0]!, v[1]!, v[2]!); g.face3(v[2]!, v[1]!, v[0]!); }
}
function hall(g: Geo, hi: boolean): void {
  const f = Face.from(HW, 0, HE, 0), l = f.len, c = l / 2, w = [sash(2, 1.5, 5.7, 7.1, { lights: 2, head: 'wheel' }), sash(5.4, 1.5, 5.7, 7.1, { lights: 2, head: 'wheel' })], lunette = [win(c, 2.4, 9.35, 9.36, { k: 0.5, glass: GL.warm, bars: 0, label: 0.3, lights: 5, head: 'none', depth: 0.2, sill: true })];
  engine(g, f, hi, 4.4, c, 3.8, 3.85, BUFF); pierced(g, f, hi, T, rect(0, 4.4, l, EAVE), w); pierced(g, f, hi, { ...T, wall: RED }, [[0, EAVE], [l, EAVE], [c, RIDGE - 0.05]], lunette);
  if (hi) { for (const q of w) voussoirs(g, f, q.c, q.w, q.vs, 0.5, 0.36, 5, RED, BUFF, 0.02); bands(g, f, RED, [[6.88, 7.1], [4.5, 4.72], [5.3, 5.42]], () => [0, l], w); g.use(RED); slab(g, f, 0, 8.72, l, 8.86, 0, 0.1, 'lr'); slab(g, f, 0, EAVE + 0.02, l, EAVE + 0.14, 0, 0.07, 'lr'); for (let k = 0; k < 25; k++) slab(g, f, 0.12 + k * 0.3, EAVE + 0.14, 0.27 + k * 0.3, 8.72, 0, 0.08, 'tb'); slab(g, f, 0, 0, c - 2.3, 0.9, 0, 0.06, 'lb'); slab(g, f, c + 2.3, 0, l, 0.9, 0, 0.06, 'rb'); g.use(CH.iron); beam(g, f.p(c, 4.62, 0), f.p(c, 4.62, 0.5), 0.04); g.use(GL.lobby); g.box(f.p(c, 0, 0.5)[0], 4.4, 0.5, 0.24, 0.36, 0.24); }
  coping(g, f, -0.45, EAVE - 0.32, c, RIDGE + 0.12, l + 0.45, WHITE, { w: 0.14, t: 0.32, d: 0.55 }); g.use(CH.slate); gableSlopes(g, f, 0, l, EAVE, RIDGE - EAVE, 0.5, HB, 0.45);
  // sides, with a chimney and dormers on the slope towards the library
  const e = Face.from(HE, 0, HE, HB), b = Face.from(HE, HB, HW, HB); pierced(g, e, hi, T, rect(0, 0, -HB, EAVE), [win(3, 0.95, 4.6, 6.7, { k: 0.5, glass: GL.warm, bars: 1, label: 0.2, depth: 0.2 }), ...[13.5, 17.5, 21.5].map((u) => sash(u, 1.2, 7.5, 7.52, { sill: false }))].slice(0, 1)); if (hi) { bands(g, e, RED, [[4.5, 4.72], [6.88, 7.1]], () => [0, 6], []); g.use(RED); slab(g, e, 0, 0, 5.8, 0.9, 0, 0.06, 'lb'); } g.use(BUFF); sheet(g, Face.from(HW, HB, HW, 0), rect(0, 0, -HB, EAVE)); sheet(g, b, [[0, 0], [l, 0], [l, EAVE], [c, RIDGE - 0.05], [0, EAVE]]);
  g.box(HE - 0.28, 10.1, -1.75, 0.62, 5, 1.1, 'yY'); g.use(RED); g.box(HE - 0.28, 12.5, -1.75, 0.8, 0.4, 1.28); g.box(HE - 0.28, 11.8, -1.75, 0.7, 0.16, 1.18);
  for (const z of [-9, -14, -19]) { const q = Face.from(HE - 0.7, z + 0.75, HE - 0.7, z - 0.75); g.use(WHITE); slab(g, q, 0, 8.9, 1.5, 10.2, -1.6, 0, 't'); g.face3(q.p(0, 10.2, 0), q.p(1.5, 10.2, 0), q.p(0.75, 10.95, 0)); g.use(GL.warm); sheet(g, q, rect(0.2, 9.1, 1.3, 10.1), [], 0.03); g.use(CH.slate); for (const [s0, s1] of [[-0.12, 0.75], [0.75, 1.62]] as const) { const y0 = s0 < 0 ? 10.1 : 11.02, y1 = s0 < 0 ? 11.02 : 10.1, D = -2.6; g.quad(q.p(s0, y0, 0.14), q.p(s1, y1, 0.14), q.p(s1, y1, D), q.p(s0, y0, D)); } }
  if (hi) { const o = f.p(l - 0.5, 6.1, 0), t = f.p(l - 0.5, 8.3, 1.9); g.use(WHITE); g.cylinder(o, t, 0.035, 0.025, 6); flag(g, f.p(l - 0.5, 7.15, 0.92), [1, 0], 0.95, 'canada', [0, 0.757, 0.654]); }
}
/** Lower part between tower and hall with a second, narrower door; behind it the old engine house. */
function link(g: Geo, hi: boolean): void {
  const z = -1.05, f = Face.from(TX + TW, z, HW, z), l = f.len, c = l / 2, w = [0.55, c, l - 0.55].map((u) => sash(u, 0.55, 6, 6.85, { depth: 0.18 })); engine(g, f, hi, 4.1, c, 2.1, 3.45, BUFF); pierced(g, f, hi, T, rect(0, 4.1, l, 7.45), w); if (hi) { for (const q of w) voussoirs(g, f, q.c, q.w, q.vs, 0.5, 0.2, 3, RED, BUFF, 0.02); bands(g, f, RED, [[5.3, 5.52], [6.7, 6.85]], () => [0, l], w); g.use(RED); slab(g, f, c - 0.12, 4.1, c + 0.12, 5.3, 0, 0.03, 'tb'); g.use(WHITE); slab(g, f, 0, 7.45, l, 7.65, 0, 0.25, 'lr'); }
  g.use(CH.slate); g.quad([TX + TW, 7.6, z + 0.25], [HW, 7.6, z + 0.25], [HW, 9.7, z - 3.2], [TX + TW, 9.7, z - 3.2]); g.use(BUFF); g.quad([TX + TW, 7.4, z - 3.2], [TX + TW, 7.4, z + 0.1], [TX + TW, 7.6, z + 0.1], [TX + TW, 9.7, z - 3.2]);
  const x0 = -8.2, z0 = TZ - TW, r = ringRect(x0, HB, HW, z0); g.use(BUFF); g.extrude(r, 0, 7.4, { bottom: false, topMat: M.concrete }); g.quad([x0, 7.4, z - 3.2 - 0.8], [HW, 7.4, z - 4], [HW, 9.7, z - 3.2], [x0, 9.7, z - 3.2]); const q = Face.from(x0, HB, x0, z0); if (hi) for (let u = 2.4; u < q.len - 1; u += 3.6) { g.use(GL.warm); sheet(g, q, rect(u - 0.55, 4.4, u + 0.55, 6.2), [], 0.02); g.use(S); slab(g, q, u - 0.65, 4.25, u + 0.65, 4.4, 0, 0.08); slab(g, q, u - 0.65, 6.2, u + 0.65, 6.4, 0, 0.04); }
}
/** The bay of our own time, with the third door. */
function bay(g: Geo, hi: boolean): void {
  const f = Face.from(HE, BZ, BE, BZ), l = f.len, c = l / 2, q = [rect(c - 1.45, 5.4, c - 0.25, 6.55), rect(c + 0.25, 5.4, c + 1.45, 6.55)], d = rect(c - 1.7, G, c + 1.7, 3.95); g.use(ORANGE); sheet(g, f, rect(0, 0, l, BH), hi ? [d, ...q] : []); for (const h of q) { if (hi) { g.use(ORANGE); reveal(g, f, h, 0, -0.18); } g.use(GL.warm); sheet(g, f, h, [], hi ? -0.18 : 0.03); if (hi) { g.use(WHITE); const m = (h[0]![0] + h[1]![0]) / 2; slab(g, f, m - 0.04, 5.4, m + 0.04, 6.55, -0.18, -0.12, 'tb'); slab(g, f, h[0]![0] - 0.08, 5.26, h[1]![0] + 0.08, 5.4, 0, 0.06); } }
  if (hi) { g.use(ORANGE); reveal(g, f, d, 0, -0.25, true); panelDoor(g, f, c - 1.7, c + 1.7, G, 3.95, DOOR, DOOR, { d: -0.25, panes: 4, rows: 7 }); g.use(BUFF); slab(g, f, c - 2, 3.95, c + 2, 4.2, 0, 0.03); letters(g, f, 'sans', 'TORONTO', c, 4.72, 0.24, { center: true, depth: 0.03, face: BLUE, side: BLUE }); letters(g, f, 'sans', 'Fire Station 312', c, 4.35, 0.24, { center: true, depth: 0.03, face: BLUE, side: BLUE }); } else { g.use(DOOR); sheet(g, f, d, [], 0.03); }
  g.use(ORANGE); g.extrude(ringRect(HE, -28.4, BE - 0.7, BZ - 0.45), 0, BH - 0.3, { bottom: false, topMat: M.concrete }); g.use(ORANGE); sheet(g, Face.from(BE, BZ, BE, BZ - 6), rect(0, 0, 6, BH)); slab(g, Face.from(BE, BZ - 6, BE - 0.7, BZ - 6), 0, 0, 0.7, BH, 0, 0, 'lrtb'); g.use(CH.lead); sweep(g, [HE, BZ, BE, BZ, BE, BZ - 6], false, [[0, BH - 0.12], [0.07, BH - 0.12], [0.07, BH + 0.08], [-0.3, BH + 0.08], [-0.3, BH - 0.35]]); g.use(M.concrete); g.quad([HE, BH - 0.28, BZ], [BE, BH - 0.28, BZ], [BE, BH - 0.28, BZ - 6], [HE, BH - 0.28, BZ - 6]);
}
function build(hi: boolean): Geo { const g = new Geo(); tower(g, hi); hall(g, hi); link(g, hi); bay(g, hi); return clean(g); }

export const fire312: LandmarkDef = {
  id: 'fire-312', name: 'Fire Station 312', blurb: 'The fire hall of the village of Yorkville. The stone over the small door shows a beaver and the trades of the first village councillors; it comes from the town hall that burned in 1941.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(173.8, -2846.8, 194.4, -2817.4)], bare: [ringRect(174.5, -2817.3, 194.4, -2808)], view: lookFrom(190, -2795, 182, -2818),
  build() { return { geo: build(true), far: build(false), lights: [{ pos: [2.2, 4.3, 0.9], color: [1, 0.85, 0.62], intensity: 24, range: 9 }], solid: [square(TW), ringRect(TX + TW, HB, HW, -1.05), ringRect(-8.2, HB, TX + TW, TZ - TW), ringRect(HW, HB, HE, 0), ringRect(HE, -28.4, BE, BZ)].map((r) => shift(r, OX, OZ)) }; },
};
