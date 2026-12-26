/**
 * Meridian Hall (1960), Front Street East at Yonge Street: a low house of limestone whose north side is bent like a bow, over it the auditorium with a front of pale panels and flanks of green copper, then the stage
 * tower. A marquee rises over the drive, its underside of dark mirrors between ribs that carry rows of bulbs; a flat canopy on thin posts runs to both sides of it, and behind that lies the lobby.
 * Outline, slopes and heights from the City's 3-D massing of 2026, everything else after street pictures of August 2026 and photos on Wikimedia Commons (docs/credits/landmarks.md). At the south-west corner stands the
 * folded foot of the tower beside it, blue metal round dark glass. The painting in the lobby and the bills are our own.
 *
 * Heights (`v`) count from the zero of the City's model; `fit` turns them into heights over the land, which falls by three metres from Front Street to the back of the house while the house stands level.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { levelled } from '../../shared/level.ts';
import { BED, BOWL, BOWLS, mhAt, ZERO } from '../../shared/meridian.ts';
import { landBase, riseAt } from '../../shared/rise.ts';
import { FJ, glazing } from './front-john.ts';
import { beam, boss, clean, Face, lerp, lookFrom, rect, reveal, sheet, slab } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { GL, L } from './mats.ts';
import { settle } from './on-land.ts';
import { pane } from './panes.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const m = (id: string, color: V3, rough: number, o: object = {}): number => defineMaterial(`lm.mh.${id}`, { color, rough, ...o }), room = { emissive: [1, 0.84, 0.62] as V3, channel: Emit.Interior, noSnow: true };
const M = {
  stone: m('limestone', [0.735, 0.705, 0.645], 0.88, { tex: 'limestone' }), soffit: m('soffit', [0.74, 0.72, 0.67], 0.9, { noSnow: true }), cream: m('band', [0.78, 0.75, 0.68], 0.8, { tex: 'limestone' }), joint: m('joint', [0.43, 0.41, 0.365], 0.95),
  granite: m('granite', [0.05, 0.05, 0.053], 0.16, { coat: 0.6 }), panel: m('panel', [0.55, 0.55, 0.515], 0.6), fin: m('fin', [0.2, 0.205, 0.195], 0.6), copper: m('copper', [0.085, 0.2, 0.155], 0.62, { tex: 'copper_patina' }), seam: m('copper.seam', [0.05, 0.125, 0.1], 0.65), roof: m('roof', [0.52, 0.51, 0.48], 0.95, { tex: 'roof_gravel' }), edge: m('edge', [0.085, 0.09, 0.095], 0.45, { metal: 0.3 }),
  mirror: m('mirror', [0.035, 0.034, 0.036], 0.09, { coat: 0.9, noSnow: true }), rib: m('rib', [0.5, 0.48, 0.44], 0.5, { metal: 0.3, noSnow: true }), bulb: m('bulb', [0.95, 0.78, 0.5], 0.4, { emissive: [1, 0.68, 0.3], emit: 5, channel: Emit.Always, noSnow: true }), glow: m('bulb.row', [0.6, 0.47, 0.3], 0.5, { emissive: [1, 0.68, 0.32], emit: 1.3, channel: Emit.Night, noSnow: true }), down: m('downlight', [0.85, 0.82, 0.74], 0.4, { emissive: [1, 0.86, 0.64], emit: 6, channel: Emit.Night, noSnow: true }),
  mull: m('mullion', [0.22, 0.19, 0.15], 0.4, { metal: 0.6 }), wood: m('lobby.wood', [0.3, 0.16, 0.08], 0.5, { ...room, emissive: [1, 0.5, 0.22], emit: 0.1 }), travertine: m('lobby.floor', [0.5, 0.44, 0.35], 0.35, { ...room, emissive: [1, 0.78, 0.5], emit: 0.07 }), wall: m('lobby.wall', [0.66, 0.59, 0.47], 0.85, { ...room, emissive: [1, 0.78, 0.52], emit: 0.18 }), ceiling: m('lobby.ceiling', [0.62, 0.57, 0.48], 0.95, { ...room, emit: 0.17 }), lamp: m('lobby.lamp', [0.8, 0.77, 0.7], 0.5, { emissive: [1, 0.86, 0.62], emit: 6, channel: Emit.Interior }),
  red: m('bill.red', [0.6, 0.05, 0.06], 0.5, { emissive: [1, 0.12, 0.1], emit: 0.5, channel: Emit.Night }), white: m('bill.white', [0.87, 0.86, 0.83], 0.5, { emissive: [1, 0.96, 0.9], emit: 0.9, channel: Emit.Night }), pink: m('bill.pink', [0.85, 0.42, 0.5], 0.5, { emissive: [1, 0.42, 0.55], emit: 1.2, channel: Emit.Night }), navy: m('sign.navy', [0.03, 0.065, 0.17], 0.45),
  blue: m('fold', [0.225, 0.285, 0.375], 0.6, { metal: 0.1 }), slate: m('fold.slate', [0.17, 0.185, 0.2], 0.5, { metal: 0.3 }), milk: m('fold.milk', [0.72, 0.76, 0.75], 0.3, { coat: 0.4 }), steel: m('fold.canopy', [0.76, 0.74, 0.66], 0.5, { metal: 0.2 }), bowl: m('bowl', [0.7, 0.685, 0.64], 0.85, { tex: 'concrete' }), kerb: m('bed', [0.6, 0.58, 0.53], 0.9, { tex: 'concrete' }), dock: m('dock', [0.36, 0.37, 0.37], 0.7, { tex: 'metal_corrugated' }), conc: m('concrete', [0.58, 0.56, 0.51], 0.92, { tex: 'concrete' }),
} as const;
/** The painting over the doors to the hall, in colours of its time. */
const ART = ([[0.62, 0.42, 0.12], [0.5, 0.16, 0.1], [0.12, 0.2, 0.3], [0.7, 0.62, 0.42], [0.2, 0.28, 0.18], [0.32, 0.14, 0.2], [0.78, 0.7, 0.52]] as V3[]).map((c, i) => m(`mural.${i}`, c, 0.8, { ...room, emissive: [c[0] * 1.3, c[1] * 1.3, c[2] * 1.3], emit: 0.5 }));
const LOBBY = pane({ size: [1.55, 2.6], joint: [0.02, 0.03], metal: [0.25, 0.21, 0.16], tint: [0.8, 0.8, 0.75], mirror: 0.1, clear: 0.82, tilt: 0.003, street: [392, 99, 330, 119] });

/** Height over the land that somebody gives us who wants to be `v` over the hall's zero at x, z. */
export function fit(x: number, v: number, z: number): number {
  if (landBase() === null) return v - 1.3; const h = riseAt(x, z), Y = v + ZERO; let a = Y - Math.max(h, ZERO) - 0.6, b = Y - Math.min(h, ZERO) + 0.6; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (c + levelled(x, c, z, h) < Y) a = c; else b = c; } return (a + b) / 2;
}
const P = (s: number, v: number, t: number): V3 => { const [x, z] = mhAt(s, t); return [x, v, z]; };
/** Wall along the front between two places of it, walked from the east to the west as all walls that look north. */
const front = (s0: number, s1: number, t: number): Face => { const [ax, az] = mhAt(s1, t), [bx, bz] = mhAt(s0, t); return Face.from(ax, az, bx, bz); };

/** The bent north side from east to west. Edges: top of the stone, of the canopy, of the stage tower and what stands beside it. */
const BOW: readonly (readonly [number, number])[] = [[395.84, 127.3], [390.7, 128], [385.6, 128.7], [380.5, 129.2], [375.3, 129.6], [370.2, 129.9], [365, 130.2], [359.8, 130.3], [354.7, 130.3], [349.5, 130.1], [344.3, 129.9], [339.2, 129.6], [334.04, 129.12]];
const TOP = 15.5, STAGE = 24.42, SIDE = 22.85, ROOF = 5.71, SOFFIT = 5.38, DEEP = -2.6, FLOOR = 1.52;
/** Marquee: where it begins and ends along the front and across, its flat top, the front edge of its underside, where that meets the band over the doors. */
const MQ = { s0: 17.89, s1: 42.07, t0: -13.53, t1: 4.25, t2: 7.6, top: 9.7, tip: 9.27, low: ROOF } as const;
const slope = (t: number): number => lerp(MQ.tip, MQ.low, (t - MQ.t0) / (MQ.t1 - MQ.t0));
/** The way in: glass between two pillars, panes beside them. */
const DOOR = { s0: 23.7, s1: 36.3, t: 5.4, head: 4.72 } as const, END = 54.6, INNER = 352.8;

function stone(g: Geo, f: Face, v0: number, v1: number, hi: boolean, holes: V2[][] = []): void {
  g.use(M.stone); sheet(g, f, rect(0, v0, f.len, v1), holes); if (!hi) return; for (const h of holes) reveal(g, f, h, 0, -0.45);
  g.use(M.joint); for (let v = Math.ceil(v0 / 1.63) * 1.63; v < v1 - 0.2; v += 1.63) if (!holes.length || v > 5.6) g.quad(f.p(0, v - 0.011, 0.006), f.p(f.len, v - 0.011, 0.006), f.p(f.len, v + 0.011, 0.006), f.p(0, v + 0.011, 0.006));
}
function body(g: Geo, hi: boolean): void {
  // the north side: stone over the canopy; east of it the wall below is dark granite
  for (let i = 1; i < BOW.length; i++) { const [ax, az] = BOW[i - 1]!, [bx, bz] = BOW[i]!, f = Face.from(ax, az, bx, bz); stone(g, f, i < 3 ? 5.55 : SOFFIT, TOP, hi); if (i < 3) { g.use(M.granite); sheet(g, f.sub(0, f.len, 0, -0.25), rect(0, DEEP, f.len, 5.56)); g.use(M.soffit).quad2([bx, 5.55, bz + 0.3], [bx, 5.55, bz], [ax, 5.55, az], [ax, 5.55, az + 0.3]); } if (hi) { g.use(M.joint); for (const u of [f.len / 2, f.len]) slab(g, f, u - 0.012, ROOF, u + 0.012, TOP - 0.2, 0, 0.007, 'lrtb'); } }
  // west side: the stone hangs over a dark recess in its northern half and comes down to the ground behind it
  const w = Face.from(334.04, 129.12, 335.21, 168.45), cut = 25.6; stone(g, w.sub(0, cut), 4.9, TOP, hi); stone(g, w.sub(cut, w.len), DEEP, TOP, hi, [rect(5.2, DEEP, 8, 3.1)]); if (hi) { g.use(M.joint); for (let u = 2.4; u < w.len; u += 2.4) slab(g, w, u - 0.012, u < cut || (u > cut + 5 && u < cut + 8.4) ? 5 : 0, u + 0.012, TOP - 0.2, 0, 0.007, 'lrtb'); }
  const r = w.sub(0, cut, 0, -1.5), openings = [rect(2.2, 1.9, 8.4, 4.5), rect(10.4, 1.9, 16.6, 4.5), rect(18.6, 1.9, 23.8, 4.5)]; g.use(M.granite); sheet(g, r, rect(0, DEEP, cut, 4.9), openings); g.use(M.soffit).quad2(w.p(0, 4.9, -1.5), w.p(0, 4.9, 0), w.p(cut, 4.9, 0), w.p(cut, 4.9, -1.5)); g.use(M.stone).quad2(w.p(cut, DEEP, -1.5), w.p(cut, DEEP, 0), w.p(cut, 4.9, 0), w.p(cut, 4.9, -1.5)); for (const h of openings) { g.use(GL.lobby); sheet(g, r, h, [], -0.12); if (hi) { g.use(M.mull); reveal(g, r, h, 0, -0.12); for (let k = 1; k < 4; k++) { const u = lerp(h[0]![0], h[1]![0], k / 4); slab(g, r, u - 0.03, h[0]![1], u + 0.03, h[2]![1], -0.12, 0.02, 'tb'); } } } if (hi) { g.use(M.down); for (let u = 1.6; u < cut; u += 3.2) g.disc(w.p(u, 4.89, -0.75), [0, -1, 0], 0.09, 8); }
  { g.use(M.mull); const u = cut + 5.2; slab(g, w, u, 2.62, u + 2.8, 2.74, -0.45, -0.32); g.use(GL.lobby); sheet(g, w, rect(u, DEEP, u + 2.8, 3.1), [], -0.44); if (hi) { g.use(M.mull); for (const k of [0, 1, 2]) slab(g, w, u + k * 1.4 - 0.05 + (k === 0 ? 0.05 : k === 2 ? -0.05 : 0), DEEP, u + k * 1.4 + 0.05, 3.1, -0.44, -0.36, 'tb'); } }
  // behind the foot of the tower and along the lane on the south side; stage tower
  for (const [ax, az, bx, bz, top] of [[335.21, 168.45, 336.71, 168.95, TOP], [336.71, 168.95, 337.01, 180.98, TOP], [337.01, 180.98, 350.65, 180.91, TOP], [350.65, 180.91, 350.53, 184.08, TOP], [350.53, 184.08, 350.02, 201.96, STAGE], [350.02, 201.96, 383.48, 200.95, STAGE], [383.48, 200.95, 383.42, 198.97, STAGE], [383.42, 198.97, 397.98, 198.53, SIDE], [397.98, 198.53, 397.5, 182.67, SIDE]] as const) { const f = Face.from(ax, az, bx, bz); g.use(top === SIDE ? M.conc : M.stone); sheet(g, f, rect(0, DEEP, f.len, top)); if (hi && f.len > 14) { g.use(M.joint); for (let u = 2.4; u < f.len - 0.5; u += 2.4) slab(g, f, u - 0.012, DEEP, u + 0.012, top - 0.3, 0, 0.007, 'lrtb'); for (let v = 1.63; v < top - 0.4; v += 1.63) slab(g, f, 0, v - 0.011, f.len, v + 0.011, 0, 0.006, 'lrtb'); } if (top !== TOP) { g.use(M.copper); slab(g, f, 0, top - 0.3, f.len, top + 0.06, 0, 0.08); } }
  for (const [ax, az, bx, bz, top] of [[383.48, 200.95, 382.92, 183.11, STAGE], [382.92, 183.11, 350.53, 184.08, STAGE], [397.5, 182.67, 382.92, 183.11, SIDE]] as const) { const f = Face.from(ax, az, bx, bz); g.use(top === SIDE ? M.conc : M.stone); sheet(g, f, rect(0, TOP, f.len, top)); g.use(M.copper); slab(g, f, 0, top - 0.3, f.len, top + 0.06, 0, 0.08); }
  const dock = (f: Face, us: readonly number[], v: number): void => { for (const u of us) { g.use(M.dock); slab(g, f, u, DEEP, u + 3.6, v, 0, 0.04); if (hi) { g.use(M.edge); slab(g, f, u - 0.16, DEEP, u, v + 0.16, 0, 0.1); slab(g, f, u + 3.6, DEEP, u + 3.76, v + 0.16, 0, 0.1); slab(g, f, u, v, u + 3.6, v + 0.16, 0, 0.1); g.use(M.down); slab(g, f, u + 1.6, v + 0.5, u + 2, v + 0.62, 0, 0.14); } } };
  dock(Face.from(350.02, 201.96, 383.48, 200.95), [6, 12.4, 22], 2.4); dock(Face.from(397.98, 198.53, 397.5, 182.67), [3, 9], 2.6);
  east(g, hi);
  // roofs, their edge
  g.use(M.roof).cap([...BOW.flatMap(([x, z]) => [x, z]), 335.21, 168.45, 336.71, 168.95, 337.01, 180.98, 350.65, 180.91, 350.53, 184.08, 382.92, 183.11, 397.5, 182.67], TOP - 0.02); g.cap([382.92, 183.11, 350.53, 184.08, 350.02, 201.96, 383.48, 200.95], STAGE - 0.02); g.cap([397.5, 182.67, 382.92, 183.11, 383.42, 198.97, 397.98, 198.53], SIDE - 0.02);
  const rim = [...BOW, [335.21, 168.45] as const, [336.71, 168.95] as const, [337.01, 180.98] as const]; g.use(M.edge); for (let i = 1; i < rim.length; i++) { const f = Face.from(...rim[i - 1]!, ...rim[i]!); slab(g, f, 0, TOP - 0.16, f.len, TOP + 0.1, -0.3, 0.05); } { const f = Face.from(397.5, 182.67, 395.84, 127.3); slab(g, f, 0, TOP - 0.16, f.len, TOP + 0.1, -0.3, 0.05); }
  if (hi) { g.use(L.panelGrey); for (const [x, z, a, b, h] of [[391, 170, 3, 4.4, 1.5], [388.6, 158, 2.2, 2.2, 1.2], [343.4, 172, 3.4, 3, 1.4], [340.6, 160, 1.8, 2.6, 1.1], [390.6, 190, 5, 4, 1.6]] as const) g.box(x, (x === 390.6 ? SIDE : TOP) + h / 2, z, a, h, b, 'y'); g.box(366, STAGE + 0.5, 192, 4, 1, 3, 'y'); }
}
/** Towards Scott Street: a strip of windows between piers under the stone, before it a ledge of concrete, below a dark basement; the northern end is granite. */
function east(g: Geo, hi: boolean): void {
  const f = Face.from(397.5, 182.67, 395.84, 127.3), n = 41.6; stone(g, f, 5.55, TOP, hi); if (hi) { g.use(M.joint); for (let u = 2.4; u < f.len; u += 2.4) slab(g, f, u - 0.012, 5.6, u + 0.012, TOP - 0.2, 0, 0.007, 'lrtb'); }
  g.use(M.soffit).quad2(f.p(0, 5.55, -0.8), f.p(0, 5.55, 0), f.p(f.len, 5.55, 0), f.p(f.len, 5.55, -0.8)); g.use(GL.dim); sheet(g, f, rect(0, 2.4, n, 5.55), [], -0.75); g.use(M.granite); sheet(g, f, rect(n, DEEP, f.len, 5.55), [], -0.2); g.use(M.fin); sheet(g, f, rect(0, DEEP, n, 1.5), [], -0.9);
  g.use(M.conc); slab(g, f, 0, 1.45, n, 2.4, -0.9, 1.25); for (let i = 0; i <= 5; i++) { const u = Math.min(n - 0.35, Math.max(0.35, i * 9.24 - (i === 5 ? 4.6 : 0))); slab(g, f, u - 0.35, DEEP, u + 0.35, 1.45, -0.9, 0.9); slab(g, f, u - 0.35, 2.4, u + 0.35, 5.55, -0.8, 0); }
  if (hi) { g.use(M.mull); for (let u = 1.54; u < n; u += 1.54) slab(g, f, u - 0.03, 2.4, u + 0.03, 5.55, -0.75, -0.66, 'tb'); slab(g, f, 0, 4.7, n, 4.76, -0.75, -0.68, 'lr'); for (const u of [5, 23.6]) { g.use(M.dock); slab(g, f, u, DEEP, u + 1.1, 1.3, -0.9, -0.86); } }
}
/** The auditorium: a fan with a sloping roof, pale panels between dark fins in front, copper with standing seams on both sides. */
const FAN: readonly (readonly [number, number])[] = [[394, 141.1], [389.3, 140.8], [384.5, 140.6], [379.8, 140.5], [375, 140.4], [370.3, 140.5], [365.6, 140.6], [360.8, 140.8], [356.1, 141], [351.3, 141.4], [346.6, 141.8], [341.9, 142.3], [337.1, 142.8]], SW = [352.4, 182] as const, SE = [381.3, 181.2] as const;
const over = (x: number, z: number): number => 38.72 - 0.003 * x - 0.1 * z;
function fan(g: Geo, hi: boolean): void {
  const p = (x: number, z: number, v: number): V3 => [x, v, z], c = (q: readonly [number, number], v: number): V3 => p(q[0], q[1], v), n = FAN.length - 1;
  for (let i = 1; i <= n; i++) {
    const [ax, az] = FAN[i - 1]!, [bx, bz] = FAN[i]!, f = Face.from(ax, az, bx, bz), ha = over(ax, az), hb = over(bx, bz), k = lerp(SE[0], SW[0], i / n), kz = lerp(SE[1], SW[1], i / n), j = lerp(SE[0], SW[0], (i - 1) / n), jz = lerp(SE[1], SW[1], (i - 1) / n);
    g.use(M.panel).quad(p(ax, az, TOP), p(bx, bz, TOP), p(bx, bz, hb), p(ax, az, ha)); g.use(M.roof).quad(p(ax, az, ha + 0.12), p(bx, bz, hb + 0.12), p(k, kz, over(k, kz) + 0.12), p(j, jz, over(j, jz) + 0.12));
    g.use(M.fin); for (const u of hi ? [0, f.len / 2] : [0]) slab(g, f, u - 0.07, TOP, u + 0.07, Math.min(ha, hb) - 0.25, 0, 0.42, 'tb'); if (hi) { slab(g, f, 0, TOP + 0.02, f.len, TOP + 0.5, 0, 0.1, 'lr'); for (const u of [f.len / 4, (f.len * 3) / 4]) slab(g, f, u - 0.02, TOP + 0.5, u + 0.02, Math.min(ha, hb) - 0.25, 0, 0.03, 'tb'); }
    g.use(M.copper); slab(g, f, 0, Math.min(ha, hb) - 0.28, f.len, Math.max(ha, hb) + 0.16, -0.3, 0.55, 'lr');
  }
  for (const [ax, az, bx, bz] of [[...FAN[n]!, ...SW], [...SE, ...FAN[0]!]] as [number, number, number, number][]) {
    const f = Face.from(ax, az, bx, bz), ha = over(ax, az) + 0.12, hb = over(bx, bz) + 0.12; g.use(M.copper).quad(f.p(0, TOP), f.p(f.len, TOP), f.p(f.len, hb), f.p(0, ha)); beam(g, f.p(0, ha, 0.05), f.p(f.len, hb, 0.05), 0.35, 0.3);
    if (hi) { g.use(M.seam); const k = Math.round(f.len / 0.72); for (let i = 0; i <= k; i++) { const u = (i / k) * f.len, h = lerp(ha, hb, i / k) - 0.12; slab(g, f, u - 0.035, TOP, u + 0.035, h, 0, 0.13, 'tb'); } }
  }
  g.use(M.copper).quad(c(SW, TOP), c(SE, TOP), c(SE, over(...SE) + 0.12), c(SW, over(...SW) + 0.12));
}

/** The flat canopy to both sides of the marquee, its posts of brass, the underside with small lamps. */
const POSTS: readonly (readonly [number, number])[] = [[0.7, 0.55], [8.5, 0.55], [16.3, 0.55], [21.2, 3.5], [38.8, 3.5], [43.7, 0.55], [50.6, 0.55], [8.5, 4.2]];
function canopy(g: Geo, hi: boolean): void {
  const q = (s: number, t: number): number[] => [...mhAt(s, t)], ring = [387.9, 108.23, ...q(MQ.s1, 0), ...q(MQ.s1, MQ.t1), ...q(MQ.s0, MQ.t1), ...q(MQ.s0, 0), 333.93, 125.73, ...BOW.slice(2).reverse().flatMap(([x, z]) => [x, z + 0.05]), 388.5, 128.35];
  g.use(M.roof).cap(ring, ROOF - 0.01); g.use(M.soffit).cap(ring, SOFFIT, false); g.use(M.edge); for (const [a, b] of [[END + 2.1, MQ.s1], [MQ.s0, 0]] as const) { const f = front(b, a, 0); slab(g, f, 0, SOFFIT - 0.02, f.len, ROOF + 0.04, -0.2, 0.06); } for (const [ax, az, bx, bz] of [[388.5, 128.3, 387.9, 108.23], [333.93, 125.73, 334.04, 129.12]] as const) { const f = Face.from(ax, az, bx, bz); slab(g, f, 0, SOFFIT - 0.02, f.len, ROOF + 0.04, -0.2, 0.06); }
  for (const [s, t] of POSTS) { const [x, z] = mhAt(s, t), up = s > 17.9 && s < 42 ? slope(t) : SOFFIT; g.use(L.brass).cylinder([x, 0.4, z], [x, up, z], 0.065, 0.065, hi ? 12 : 4, false); if (hi) g.use(M.edge).cylinder([x, 0, z], [x, 2.25, z], 0.075, 0.075, 12, 'top'); }
  if (hi) { g.use(M.down); for (const [s0, s1, t0, t1] of [[1.6, 16.6, 1.6, 3.4], [44, 54, 1.2, 3.6]] as const) for (const t of [t0, t1]) for (let s = s0; s <= s1; s += 2.5) g.disc(P(s, SOFFIT - 0.012, t), [0, -1, 0], 0.085, 10); }
}
function marquee(g: Geo, hi: boolean): void {
  const { s0, s1, t0, t1, t2, top, tip, low } = MQ; g.use(M.roof).quad(P(s1, top, t0), P(s0, top, t0), P(s0, top, t2), P(s1, top, t2)); g.use(M.edge);
  for (const [s, east] of [[s0, false], [s1, true]] as const) { const [ax, az] = mhAt(s, east ? t2 : t0), [bx, bz] = mhAt(s, east ? t0 : t2), f = Face.from(ax, az, bx, bz), u = (t: number): number => (east ? t2 - t : t - t0), o: V2[] = [[u(t0), tip], [u(t1), low], [u(t2), low], [u(t2), top], [u(t0), top]]; sheet(g, f, east ? o.reverse() : o); }
  const f = front(s0, s1, t0); slab(g, f, 0, tip - 0.03, f.len, top + 0.06, -0.3, 0.05); const b = front(s0, s1, t2).back(); sheet(g, b, rect(0, low, b.len, top)); g.use(M.mirror).quad(P(s0, low, t1), P(s0, tip, t0), P(s1, tip, t0), P(s1, low, t1)); g.use(M.edge).quad(P(s0, low, t2), P(s0, low, t1), P(s1, low, t1), P(s1, low, t2));
  const n = 11, w = (s1 - s0) / n, L0 = Math.hypot(t1 - t0, tip - low), up: V3 = P(0, (t1 - t0) / L0, 0); void up;
  for (let i = 0; i <= n; i++) { const s = i === 0 ? s0 + 0.2 : i === n ? s1 - 0.2 : s0 + i * w; g.use(M.rib); beam(g, P(s, tip - 0.07, t0 + 0.05), P(s, low - 0.07, t1), 0.36, 0.17); if (!hi) { g.use(M.glow); beam(g, P(s, tip - 0.17, t0 + 0.2), P(s, low - 0.17, t1 - 0.2), 0.3, 0.03); continue; }
    g.use(M.bulb); const k = 40; for (const o of [-0.135, 0.135]) for (let j = 0; j < k; j++) { const t = lerp(t0 + 0.35, t1 - 0.25, j / (k - 1)), y = slope(t) - 0.17, r = 0.042; for (const [a, c] of [[-r, 0], [0, r], [r, 0], [0, -r]].map((q, h, l) => [q, l[(h + 1) % 4]!] as const)) g.face3(P(s + o + a[0]!, y, t + a[1]!), P(s + o + c[0]!, y, t + c[1]!), P(s + o, y - 0.05, t)); } }
  if (hi) { g.use(M.fin); for (let t = t0 + 2.95; t < t1 - 1; t += 2.95) beam(g, P(s0 + 0.2, slope(t) - 0.004, t), P(s1 - 0.2, slope(t) - 0.004, t), 0.02, 0.012); g.use(M.down); for (let i = 0; i < 8; i++) { const s = 23.2 + i * 1.94, t = 1.5, y = slope(t) - 0.02; g.disc(P(s, y, t), [0, -1, 0], 0.14, 12); } }
}

/** Glass, pillars of granite and the band with the name; the walls of the lobby beyond them. */
function lobby(g: Geo, glass: Geo | null, hi: boolean): void {
  const { s0, s1, t, head } = DOOR, win = (a: V3, b: V3, c: V3, d: V3, n: number, k: number, bar = 0.055): void => glazing(g, glass, a, b, c, d, n, k, { kind: LOBBY, mat: M.mull, bar, deep: bar * 1.8, both: false, ...(glass ? {} : { dim: GL.lobby }) }), low = 0.6;
  const wide = front(MQ.s0, MQ.s1, MQ.t1), at = (s: number): number => MQ.s1 - s; g.use(M.cream); slab(g, wide, 0, head, at(37.6), ROOF, -0.3, 0); slab(g, wide, at(22.4), head, wide.len, ROOF, -0.3, 0); g.use(M.mull); slab(g, wide, at(37.6), head, at(22.4), ROOF, -0.3, 0.06);
  if (hi) letters(g, wide, 'geo', 'MERIDIAN HALL', at(30), head + 0.2, 0.6, { center: true, face: L.brass, side: L.brass, d: 0.06, depth: 0.07, track: 0.05, tol: 0.012 });
  g.use(M.soffit).quad(P(MQ.s0, head, t), P(MQ.s0, head, MQ.t1), P(MQ.s1, head, MQ.t1), P(MQ.s1, head, t)); if (hi) { g.use(M.down); for (let s = 19; s < 42; s += 1.9) g.disc(P(s, head - 0.01, 4.85), [0, -1, 0], 0.07, 10); }
  g.use(M.granite); for (const s of [s0 - 0.65, s1 + 0.65]) { const f = front(s - 0.6, s + 0.6, t - 0.85); slab(g, f, 0, low, f.len, head, -1.2, 0); if (hi) { g.use(s < 30 ? M.white : M.red); slab(g, f, 0.24, 2.1, f.len - 0.24, 3.7, 0, 0.05); ['WINTER', 'SPRING', 'SUMMER'].slice(s < 30 ? 1 : 0, s < 30 ? 3 : 2).forEach((q, i) => letters(g, f, 'geo', q, f.len / 2, 3.1 - i * 0.42, 0.105, { center: true, face: s < 30 ? M.red : M.white, d: 0.05, depth: 0.01, tol: 0.02 })); g.use(M.granite); } }
  win(P(s1, low, t), P(s0, low, t), P(s0, head, t), P(s1, head, t), 8, 1, 0.07); win(P(s0 - 1.3, low, t), P(MQ.s0 + 0.1, low, t), P(MQ.s0 + 0.1, head, t), P(s0 - 1.3, head, t), 3, 1); win(P(MQ.s1 - 0.1, low, t), P(s1 + 1.3, low, t), P(s1 + 1.3, head, t), P(MQ.s1 - 0.1, head, t), 3, 1);
  if (hi) { const f = front(s0, s1, t - 0.02), w = f.len / 8; g.use(M.mull); slab(g, f, 0, 3.86, f.len, 3.98, -0.1, 0.1); g.use(L.brass); for (let i = 1; i < 8; i++) { if (i % 2) for (const o of [-0.13, 0.13]) slab(g, f, i * w + o - 0.02, 2.35, i * w + o + 0.02, 2.95, 0.1, 0.14); } }
  // the return towards the bent wall, the glass along that, granite to the east of the marquee
  const a = P(MQ.s0 + 0.05, 0, t), wall = Face.from(a[0], a[2], INNER, 130.55); win(wall.p(0, low), wall.p(wall.len, low), wall.p(wall.len, SOFFIT), wall.p(0, SOFFIT), Math.max(2, Math.round(wall.len / 1.6)), 1); g.use(M.mull).box(a[0], (low + SOFFIT) / 2, a[2], 0.24, SOFFIT - low, 0.24, 'Yy');
  const along = Face.from(INNER, 130.45, 334.6, 129.45), bill = (f: Face, u: number, w: number, ink: number, back: number, words: readonly string[]): void => { g.use(back); slab(g, f, u, 1.75, u + w, 4.7, 0.04, 0.1); if (!hi) return; words.forEach((q, i) => { const h = Math.min(0.62, (w - 0.3) / lettersWidth('geo', q, 1)); letters(g, f, 'geo', q, u + w / 2, 3.95 - i * 0.78, h, { center: true, face: ink, d: 0.1, depth: 0.012, tol: 0.03 }); }); };
  win(along.p(0, low), along.p(11.2, low), along.p(11.2, SOFFIT), along.p(0, SOFFIT), 7, 1); g.use(M.granite); slab(g, along, 11.2, low, along.len, SOFFIT, -0.3, 0.02); bill(along, 11.7, 1.9, M.white, M.red, ['MUSIC', 'DANCE', 'STAGE']); bill(along, 13.9, 2, M.red, M.white, ['ON', 'NOW']); g.use(M.dock); slab(g, along, 16.3, low, 17.4, 3.7, 0.02, 0.06);
  const g1 = front(MQ.s1, END, 4.5); g.use(M.granite); slab(g, g1, 0, DEEP + 1, g1.len, SOFFIT, -0.3, 0); bill(g1, 1.6, 1.9, M.white, M.navy, ['OPERA', 'IN MAY']); bill(g1, 5.2, 1.9, M.navy, M.white, ['FILM', 'WITH', 'MUSIC']); bill(g1, 8.8, 1.9, M.white, M.red, ['JAZZ', 'IN JUNE']);
  const e = P(END, 0, 4.5), side = Face.from(387.6, 128.5, e[0], e[2]); g.use(M.granite); sheet(g, side, rect(0, DEEP, side.len, SOFFIT)); const j = front(MQ.s1 - 0.06, MQ.s1 + 0.06, 4.5); slab(g, j, 0, low, j.len, SOFFIT, -0.95, 0);
  if (!hi) return;
  // inside: floor and ceiling, the long back wall with its doors and the painting over them, a desk, lamps
  const ring = [...mhAt(END - 0.1, 4.7), ...mhAt(MQ.s0 + 0.1, 5.5), INNER, 130.7, 335.6, 129.8, 335.6, 138, 387.4, 138, 387.4, 128.5]; g.use(M.travertine).cap(ring, FLOOR); g.use(M.ceiling).cap(ring, SOFFIT - 0.05, false); const back = Face.from(387.4, 138, 335.6, 138), W = back.len; g.use(M.wall); sheet(g, back, rect(0, FLOOR - 0.1, W, SOFFIT)); sheet(g, Face.from(335.6, 138, 335.6, 129.8).back(), rect(0, FLOOR - 0.1, 8.2, SOFFIT)); sheet(g, Face.from(387.4, 113.2, 387.4, 138), rect(0, FLOOR - 0.1, 24.8, SOFFIT));
  g.use(M.wood); for (let i = 0; i < 9; i++) { const u = 5.2 + i * 5.1; slab(g, back, u - 1.05, FLOOR, u + 1.05, FLOOR + 2.15, 0, 0.05); } g.use(L.brass); for (let i = 0; i < 9; i++) for (const o of [-0.1, 0.1]) { const u = 5.2 + i * 5.1 + o; slab(g, back, u - 0.02, FLOOR + 0.8, u + 0.02, FLOOR + 1.4, 0.05, 0.09); }
  const bits = 34; for (let i = 0; i < bits; i++) { const r = (k: number): number => { const q = Math.sin(i * 12.98 + k * 78.2) * 43758.5; return q - Math.floor(q); }, u0 = 8 + (i * (W - 16)) / bits, u1 = u0 + (W - 16) / bits, a0 = FLOOR + 2.3, b0 = SOFFIT - 0.15, c = lerp(a0, b0, 0.25 + 0.5 * r(1)), d = lerp(a0, b0, 0.25 + 0.5 * r(2)); g.use(ART[Math.floor(r(3) * 7)]!); boss(g, back, [[u0, a0], [u1, a0], [u1, d], [u0, c]], 0, 0.04); g.use(ART[Math.floor(r(4) * 7)]!); boss(g, back, [[u0, c], [u1, d], [u1, b0], [u0, b0]], 0, 0.04); g.use(ART[Math.floor(r(5) * 7)]!); if (i % 3 === 0) boss(g, back, Array.from({ length: 10 }, (_, k): V2 => [u0 + 0.6 + Math.cos(k * 0.628) * 0.5, lerp(a0, b0, 0.5) + Math.sin(k * 0.628) * 0.42]), 0.04, 0.05); }
  g.use(M.lamp); for (let x = 339; x < 387; x += 3.4) for (const z of [132.6, 135.6]) g.disc([x, SOFFIT - 0.06, z], [0, -1, 0], 0.16, 12); for (let s = 20; s < 53; s += 3.3) g.disc(P(s, SOFFIT - 0.06, 7.4), [0, -1, 0], 0.16, 12);
  g.use(M.wood).box(344, FLOOR + 0.55, 134.4, 5.4, 1.1, 0.8, 'y'); g.use(L.brass).box(344, FLOOR + 1.12, 134.4, 5.6, 0.05, 1, ''); g.use(M.stone); for (const x of [347.8, 357.2, 366.6, 376]) g.cylinder([x, FLOOR, 133.8], [x, SOFFIT, 133.8], 0.32, 0.32, 18, false);
}

/** The name high on the stone towards Yonge Street, with a mark of our own. */
function sign(g: Geo): void {
  const w = Face.from(334.04, 129.12, 335.21, 168.45), u = 2.2, v = 12.1; g.use(M.navy); slab(g, w, u, v, u + 2.1, v + 2.1, 0, 0.12); g.use(M.white); for (const [a, b] of [[[0.45, 0.45], [0.45, 1.65]], [[0.45, 1.65], [1.05, 0.95]], [[1.05, 0.95], [1.65, 1.65]], [[1.65, 1.65], [1.65, 0.45]]] as const) beam(g, w.p(u + a[0], v + a[1], 0.13), w.p(u + b[0], v + b[1], 0.13), 0.2, 0.03, w.n);
  letters(g, w, 'geo', 'Meridian', u + 2.6, v + 1.18, 0.92, { face: M.navy, side: M.navy, d: 0.01, depth: 0.08, tol: 0.015 }); letters(g, w, 'geo', 'Hall', u + 2.6, v + 0.02, 0.92, { face: M.navy, side: M.navy, d: 0.01, depth: 0.08, tol: 0.015 });
}

/** Foot of the tower beside the hall: dark glass in a frame of folded blue metal, a canopy of white steel, and the fold that runs on along Yonge Street as a wall with two openings. */
const FOLD = Face.from(324, 147, 321.7, 166.6);
function foot(g: Geo, hi: boolean): void {
  const f = Face.from(320.85, 167.42, 321.26, 181.04), n = Face.from(335.2, 166.83, 320.85, 167.42), T = 8.55, inner: V2[] = [[1.5, DEEP], [f.len - 0.2, DEEP], [f.len - 0.2, 7.5], [2.3, 6.6]]; g.use(M.blue); sheet(g, f, [[0, DEEP], [f.len, DEEP], [f.len, T + 0.5], [0.5, T - 0.7], [0, T - 1.2]], [inner], 0.35); reveal(g, f, inner, 0.35, 0); g.quad(f.p(0, DEEP, 0), f.p(0, DEEP, 0.35), f.p(0, T - 1.2, 0.35), f.p(0, T - 1.2, 0)); g.quad2(f.p(0.5, T - 0.7, 0.35), f.p(f.len, T + 0.5, 0.35), f.p(f.len, T + 0.5, -0.6), f.p(0.5, T - 0.7, -0.6));
  g.use(GL.dim); sheet(g, f, inner); const face = f.sub(0, f.len, 0, 0.02); for (let i = 0; i < 9; i++) { const u0 = 2.4 + i * 1.24, u1 = u0 + 1.2; if (i === 2 || i === 6) { g.use(M.milk); slab(g, face, u0, DEEP, u1, 6.5, 0, 0.05); } else if (i % 3 === 0) { g.use(M.slate); slab(g, face, u0, DEEP, u1, 2.4, 0, 0.04); } if (hi) { g.use(M.edge); slab(g, face, u0 - 0.05, DEEP, u0 + 0.01, 6.6 + i * 0.09, 0, 0.09, 'tb'); } } if (hi) { g.use(M.edge); for (const v of [2.4, 3.9]) slab(g, face, 2, v - 0.05, f.len - 0.2, v + 0.05, 0, 0.09, 'lr'); }
  g.use(M.blue); sheet(g, n, [[0, DEEP], [n.len, DEEP], [n.len, T - 1.2], [n.len - 0.6, T - 0.7], [0, T - 0.7]], [rect(2, 1.6, 9.5, 5.4)]); g.use(GL.dim); sheet(g, n, rect(2, 1.6, 9.5, 5.4), [], -0.2); if (hi) { g.use(M.edge); reveal(g, n, rect(2, 1.6, 9.5, 5.4), 0, -0.2); for (let u = 3.5; u < 9; u += 1.5) slab(g, n, u - 0.03, 1.6, u + 0.03, 5.4, -0.2, -0.1, 'tb'); }
  g.use(M.slate).quad2([320.9, T - 0.7, 167.4], [321.3, T + 0.5, 181], [337, T + 0.5, 180.98], [335.2, T - 0.7, 166.85]);
  // canopy: two rails and struts between them, panes over it
  g.use(M.steel); const c = (u: number, v: number, d: number): V3 => f.p(u, v, d); beam(g, c(1.2, 4.5, 2.1), c(f.len, 4.7, 2.1), 0.2, 0.26); beam(g, c(1.2, 4.1, 0.35), c(f.len, 4.3, 0.35), 0.18, 0.22); const k = hi ? 6 : 3; for (let i = 0; i <= k; i++) { const u = lerp(1.6, f.len - 0.3, i / k), y = lerp(0, 0.2, i / k); beam(g, c(u, 4.1 + y, 0.35), c(u, 4.5 + y, 2.1), 0.12, 0.16); if (hi && i < k) beam(g, c(u, 4.12 + y, 0.4), c(u + 2, 4.52 + y, 2.05), 0.08, 0.1); }
  // the fold: a wall that climbs towards the tower, one opening to walk through and one with three corners
  const way: V2[] = [[9.8, DEEP], [14.6, DEEP], [13.9, 3.7], [10.9, 3.5]], gap: V2[] = [[16.2, DEEP], [19.4, DEEP], [19, 5.1]], out: V2[] = [[0, DEEP], [FOLD.len, DEEP], [FOLD.len, 6.4], [15.4, 7.3], [6, 5.5], [0.9, 4.4]], th = 0.6; g.use(M.blue); sheet(g, FOLD, out, [way, gap]); { const b = FOLD.back(-th), flip = (l: V2[]): V2[] => l.map(([u, v]): V2 => [FOLD.len - u, v]).reverse(); sheet(g, b, flip(out), [flip(way), flip(gap)]); } reveal(g, FOLD, way, 0, -th); reveal(g, FOLD, gap, 0, -th); for (let i = 2; i < out.length; i++) { const p = out[i]!, q = out[(i + 1) % out.length]!; g.quad2(FOLD.p(p[0], p[1]), FOLD.p(q[0], q[1]), FOLD.p(q[0], q[1], -th), FOLD.p(p[0], p[1], -th)); }
  if (hi) { g.use(M.slate); for (const [a, b] of [[[5.4, 0.3], [6, 5.4]], [[10.9, 3.5], [10.2, 6.25]], [[13.9, 3.7], [15.4, 7.2]], [[2.8, 0.6], [3, 4.8]]] as const) beam(g, FOLD.p(a[0], a[1], 0.002), FOLD.p(b[0], b[1], 0.002), 0.02, 0.012); }
}
/** What stands on the ground itself. Heights over the land. */
const SIGN = [[333.6, 117.2], [325.4, 120.1]] as const, BOLLARDS: readonly (readonly [number, number])[] = [[1.9, -11.6], [4.4, -10.5], [6.9, -9.4], [9.4, -8.5], [12.3, -8.2], [15.2, -8.2]].map(([s, t]) => mhAt(s!, t!));
function ground(g: Geo): void {
  const y = 0.157, lot = [394.54, 89.8, 394.16, 89.8, 335.83, 107.78, 335.56, 107.95, 335.37, 108.31, 335.42, 108.72, 335.66, 109, 339.05, 111.18, 340.39, 111.76, 341.8, 112.15, 344.27, 112.39, 355.37, 108.86, 378.61, 102.03, 389.09, 98.52, 390.19, 98.03, 391.2, 97.37, 392.09, 96.56, 392.84, 95.62, 393.43, 94.58, 395.05, 90.4, 394.88, 90.02]; g.use(FJ.sett).cap(lot, y);
  const strip = (s0: number, s1: number, t0: number, t1: number, mat: number, h: number): void => { g.use(mat); for (let s = s0; s < s1 - 0.01; s += 4) { const e = Math.min(s1, s + 4); g.quad(P(e, h, t0), P(s, h, t0), P(s, h, t1), P(e, h, t1)); } }; strip(MQ.s0, MQ.s1, -9, 5.3, FJ.sett, y + 0.004); for (const s of [MQ.s0 + 0.2, MQ.s1 - 0.2]) strip(s - 0.2, s + 0.2, -9, 5.3, FJ.dark, y + 0.008); strip(0, MQ.s0, 0.2, 3.2, FJ.sett, y + 0.002); strip(MQ.s1, END, 0.2, 4.4, FJ.sett, y + 0.002);
  for (const [x, z] of BOWLS) { g.use(M.bowl).lathe(x, z, [[0.42, y], [0.5, y + 0.06], [0.95, y + 0.3], [BOWL.r, y + BOWL.h - 0.07], [BOWL.r, y + BOWL.h], [BOWL.r - 0.13, y + BOWL.h], [BOWL.r - 0.16, y + BOWL.soil]], 32); g.use(FJ.soil).disc([x, y + BOWL.soil, z], [0, 1, 0], BOWL.r - 0.15, 24); }
  g.use(M.edge); for (const [x, z] of BOLLARDS) { g.cylinder([x, 0, z], [x, 1.02, z], 0.085, 0.085, 14, 'top'); }
}
/** The bed along Yonge Street and the low wedge at the corner that shows what is on. */
function yard(g: Geo, hi: boolean): void {
  const { x0, x1, z0, z1, v } = BED; g.use(M.kerb); for (const [ax, az, bx, bz] of [[x1, z0, x0, z0], [x0, z0, x0, z1], [x0, z1, x1, z1], [x1, z1, x1, z0]] as const) { const f = Face.from(ax, az, bx, bz); slab(g, f, 0, DEEP + 0.8, f.len, v, -0.28, 0); } g.use(FJ.soil).cap([x1, z0, x0, z0, x0, z1, x1, z1], v - 0.12);
  const f = Face.from(...SIGN[0], ...SIGN[1]), b = f.back(-0.7), base = 1.86, peak = f.len * 0.68, tri: V2[] = [[0.1, base], [f.len, base], [peak, base + 2.5]], mir = tri.map(([u, q]): V2 => [f.len - u, q]).reverse(); g.use(M.edge); for (const [p, l] of [[f, tri], [b, mir]] as const) sheet(g, p, l); g.quad2(f.p(0.1, base, 0), f.p(peak, base + 2.5, 0), f.p(peak, base + 2.5, -0.7), f.p(0.1, base, -0.7)); g.quad2(f.p(peak, base + 2.5, 0), f.p(f.len, base, 0), f.p(f.len, base, -0.7), f.p(peak, base + 2.5, -0.7)); slab(g, f, 0, base - 0.6, f.len, base, -0.7, 0);
  for (const [p, s] of [[f, 1], [b, -1]] as const) { const k = (u: number, q: number): V2 => (s > 0 ? [u, q] : [f.len - u, q]), l = [k(1, base + 0.14), k(f.len - 0.62, base + 0.14), k(peak - 0.02, base + 2.2)]; g.use(M.pink); sheet(g, p, s > 0 ? l : [...l].reverse(), [], 0.012); if (hi) { letters(g, p, 'geo', 'ON STAGE', s > 0 ? peak - 0.55 : f.len - peak + 0.55, base + 0.86, 0.42, { center: true, face: M.white, d: 0.014, depth: 0.012, tol: 0.03 }); letters(g, p, 'geo', 'TONIGHT AT EIGHT', s > 0 ? peak - 0.6 : f.len - peak + 0.6, base + 0.3, 0.32, { center: true, face: M.white, d: 0.014, depth: 0.012, tol: 0.03 }); } }
}

const OX = 364, OZ = 150, home = (g: Geo, land = true): Geo => (land ? settle(g, (x, v, z) => fit(x, v, z) - v) : g).transformed(m4.translate(-OX, 0, -OZ));
let corners = 0;
function shape(hi: boolean, glass: Geo | null): Geo { const g = new Geo(); body(g, hi); fan(g, hi); canopy(g, hi); marquee(g, hi); lobby(g, glass, hi); if (hi) sign(g); foot(g, hi); yard(g, hi); clean(g); if (hi) corners = g.pos.length; const o = home(g); if (hi) { const s = new Geo(); ground(s); o.append(home(clean(s), false)); } return o; }
function build(): LandmarkBuild {
  const glass = new Geo(), geo = shape(true, glass), lights: PropLight[] = [], lamp = (p: V3, intensity: number, range: number, color: V3 = [1, 0.78, 0.5]): void => void lights.push({ pos: [p[0] - OX, fit(p[0], p[1], p[2]), p[2] - OZ], color, intensity, range });
  for (const [s, t] of [[23, -7], [30, -8], [37, -7], [26, 0], [34, 0]] as const) lamp(P(s, slope(t) - 0.9, t), 30, 13); for (const x of [342, 354, 366, 379]) lamp([x, 4.6, 133], 26, 12, [1, 0.84, 0.62]); for (const s of [5, 13, 48]) lamp(P(s, 4.8, 2.4), 12, 8, [1, 0.86, 0.66]); lamp([332.9, 4.2, 142], 10, 9, [1, 0.86, 0.66]);
  const q = (s: number, t: number): number[] => [...mhAt(s, t)], piece = (u0: number, u1: number): number[] => [FOLD.p(u1, 0, 0.05), FOLD.p(u0, 0, 0.05), FOLD.p(u0, 0, -0.65), FOLD.p(u1, 0, -0.65)].flatMap((p) => [p[0], p[2]]), wall = (a: number[], b: number[], n: number): number[][] => Array.from({ length: n }, (_, i) => [lerp(a[0]!, b[0]!, i / n), lerp(a[1]!, b[1]!, i / n), lerp(a[0]!, b[0]!, (i + 1) / n), lerp(a[1]!, b[1]!, (i + 1) / n), -0.6, 3.6]);
  return {
    corners, geo, far: shape(false, null), panes: home(glass), lights,
    solid: [[395.84, 127.3, 388, 128.4, 387.7, 113.1, ...q(MQ.s1, 4.5), ...q(MQ.s1, 5.4), ...q(MQ.s0, 5.4), INNER, 130.5, 334.04, 129.12, 335.21, 168.45, 336.71, 168.95, 337.01, 180.98, 350.65, 180.91, 350.02, 201.96, 383.48, 200.95, 383.42, 198.97, 397.98, 198.53], [335.2, 166.83, 320.85, 167.42, 321.26, 181.04, 337.01, 180.98], piece(0, 9.8), piece(14.6, FOLD.len), [BED.x1, BED.z0, BED.x0, BED.z0, BED.x0, BED.z1, BED.x1, BED.z1], [...SIGN[0], ...SIGN[1], SIGN[1][0] + 0.27, SIGN[1][1] + 0.68, SIGN[0][0] + 0.27, SIGN[0][1] + 0.68]],
    shut: [...wall(q(MQ.s1, 5.35), q(MQ.s0, 5.35), 8), ...wall(q(MQ.s0, 5.35), [INNER, 130.45], 2), ...wall([INNER, 130.4], [341.5, 129.85], 4)],
    loose: [...POSTS.map(([s, t]) => [...mhAt(s, t), 0.14] as const), ...BOWLS.map(([x, z]) => [x, z, BOWL.r] as const), ...BOLLARDS.map(([x, z]) => [x, z, 0.16] as const)],
  };
}
export const meridianHall: LandmarkDef = {
  id: 'meridian-hall', name: 'Meridian Hall', blurb: 'A house for opera, dance and music since 1960, once called the O\'Keefe Centre. Its marquee rises over the drive on Front Street with rows of bulbs.', x: OX, z: OZ, yaw: 0, late: true,
  clear: [[399, 99, 330, 99, 319, 166, 319, 181, 351.6, 181, 351, 203, 399, 203]], bare: [[388, 98, 336, 112, 332, 129, 320, 146, 320, 182, 338, 182, 338, 131, 388, 130]], view: lookFrom(322, 88, 352, 118), build,
};
