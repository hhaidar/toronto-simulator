/**
 * Harbord Collegiate Institute, a school since 1892 in the house of about 1931: brown brick in the manner of a Lombard abbey. Low assembly hall with a copper roof in the middle, three stone doorways under
 * a balcony; tall round-arched windows on either side; two square towers with little arches under their upper storey; behind them the long wings of classrooms. Plan after OpenStreetMap, heights after the
 * City's survey and a photograph (docs/credits/north-west.md). The model stands square, its front to the south; `yaw` turns it.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { GREY, op, stonewall, type Op } from './campus-mullions.ts';
import { CH, corbels, facet, hoop, lancet, slope, type Dress } from './church-kit.ts';
import { flagOnPole } from './dress.ts';
import { Face, TAU, clean, lookFrom, rect, ringRect, sheet, slab, steps, worldRing } from './kit.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

/** Origin: middle of the front of the hall, on the ground. */
const OX = -2117.36, OZ = -2250.2, YAW = -0.0195, W = worldRing(OX, OZ, YAW), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax, az, bx, bz);
const BRICK = defineMaterial('lm.harbord.brick', { color: [0.415, 0.3, 0.205], rough: 0.92, tex: 'brick_buff' }), PALE = CH.tan, STONE = CH.stone, IRON = CH.iron;
const T: Dress = { ...GREY, wall: BRICK, trim: STONE, roof: CH.slate, metal: CH.copper, frame: L.frameDark };
/** Stone foot; hall, links and wings; towers to the string, to the eave and to the tip; half the hall, inner and outer side of a tower, outer side of a wing. */
const FOOT = 1.7, HALL = 12.1, LINK = 10.4, WING = 16.2, STRING = 14.3, EAVE = 17.1, TIP = 18.7, HX = 13.3, TA = 26.66, TB = 31.7, WX = 38.84, ZL = -1.71, ZW = -5.1;

/** Shared foot, courses and coping of a wall. */
function dress(g: Geo, hi: boolean, f: Face, top: number, at: readonly number[] = [], gaps: readonly (readonly [number, number])[] = []): void {
  g.use(STONE); const side = hi ? 'lr' : 'lrtb'; let u = 0; for (const [a, b] of [...gaps, [f.len, f.len]] as const) { if (a > u + 0.05) slab(g, f, u, 0, a, FOOT, 0, 0.08, hi ? 'b' : 'lrtb'); u = b; } for (const v of at) slab(g, f, 0, v, f.len, v + 0.22, 0, 0.08, side); slab(g, f, -0.04, top - 0.02, f.len + 0.04, top + 0.16, hi ? -0.35 : 0, 0.07, side); if (!hi) return; g.use(BRICK); const b = f.back(-0.35); sheet(g, b, rect(0, top - 0.7, b.len, top));
}
/** Round disc of stone. */
function disc(g: Geo, hi: boolean, f: Face, c: number, v: number, r: number): void { g.use(STONE); sheet(g, f, Array.from({ length: hi ? 14 : 6 }, (_, i): V2 => [c + Math.cos((i / (hi ? 14 : 6)) * TAU) * r, v + Math.sin((i / (hi ? 14 : 6)) * TAU) * r]), [], 0.03); if (hi) { hoop(g, f, c, v, r * 0.72, r * 1.08, 0.08, 14, 0.03); g.use(BRICK); sheet(g, f, Array.from({ length: 8 }, (_, i): V2 => [c + Math.cos((i / 8) * TAU) * r * 0.28, v + Math.sin((i / 8) * TAU) * r * 0.28]), [], 0.045); } }
/** Pale stone up the edge of a wall, with teeth. */
function teeth(g: Geo, hi: boolean, f: Face, u: number, s: number, v0: number, v1: number): void { g.use(STONE); if (!hi) { sheet(g, f, rect(Math.min(u, u + s * 0.4), v0, Math.max(u, u + s * 0.4), v1), [], 0.04); return; } const n = Math.round((v1 - v0) / 0.42), h = (v1 - v0) / n; for (let i = 0; i < n; i++) { const w = i % 2 ? 0.34 : 0.58; slab(g, f, Math.min(u, u + s * w), v0 + i * h, Math.max(u, u + s * w), v0 + (i + 1) * h, 0, 0.05, 'tb'); } }
/** Little balcony: stone slab on brackets, with a stone front or iron bars. */
function balcony(g: Geo, f: Face, c: number, w: number, v: number, iron: boolean): void {
  g.use(STONE); slab(g, f, c - w / 2, v - 0.18, c + w / 2, v, 0, 0.62, ''); for (const s of [-1, 1]) slab(g, f, c + s * (w / 2 - 0.22) - 0.1, v - 0.62, c + s * (w / 2 - 0.22) + 0.1, v - 0.18, 0, 0.42, '');
  if (!iron) { slab(g, f, c - w / 2, v, c + w / 2, v + 0.75, 0.48, 0.6, ''); for (const s of [-1, 1]) slab(g, f, c + s * (w / 2 - 0.06) - 0.06, v, c + s * (w / 2 - 0.06) + 0.06, v + 0.75, 0, 0.48, ''); g.use(CH.soot); for (let i = 0; i < 5; i++) { const u = c - w / 2 + ((i + 0.5) * w) / 5; sheet(g, f, lancet(u, 0.2, v + 0.14, v + 0.46, 0.5, 2), [], 0.612); } return; }
  g.use(IRON); slab(g, f, c - w / 2, v + 0.8, c + w / 2, v + 0.86, 0.54, 0.6, ''); for (const s of [-1, 1]) slab(g, f, c + s * (w / 2 - 0.03) - 0.03, v + 0.8, c + s * (w / 2 - 0.03) + 0.03, v + 0.86, 0, 0.54, 'tb'); const n = Math.round(w / 0.17); for (let i = 0; i <= n; i++) { const u = c - w / 2 + 0.02 + (i * (w - 0.04)) / n, p = f.p(u, v, 0.57); g.cylinder(p, [p[0], v + 0.8, p[2]], 0.012, 0.012, 3, false); }
}
/** Two round-headed lights with a slender column between them. */
function twin(g: Geo, hi: boolean, f: Face, c: number, v: number, t: number): void { if (!hi) return; g.use(STONE); const p = f.p(c, 0, -0.02); g.cylinder([p[0], v, p[2]], [p[0], t - 0.1, p[2]], 0.075, 0.065, 8, false); g.cylinder([p[0], t - 0.12, p[2]], [p[0], t + 0.08, p[2]], 0.07, 0.15, 8, 'top'); g.cylinder([p[0], v, p[2]], [p[0], v + 0.12, p[2]], 0.13, 0.09, 8, 'top'); }
const pair = (c: number, v: number, t: number, w = 0.66): Op[] => [-1, 1].map((s) => op(c + s * (w / 2 + 0.11), w, v, t, { k: 0.5, r: 0.2, plain: true, deep: 0.3, x: [0.5], lite: true }));
/** Doorway: round arch of stone with shafts, oak doors, carved half circle over them. `sill` is reached by steps. */
function portal(g: Geo, hi: boolean, f: Face, c: number, w: number, sill: number, t: number, wide: number): void {
  if (!hi) { g.use(STONE); sheet(g, f, lancet(c, w + wide * 2, 0, t, 0.5, 3), [], 0.12); g.use(CH.oak); sheet(g, f, lancet(c, w, sill, t, 0.5, 2), [], 0.16); return; }
  const D = -0.42; g.use(CH.oak); slab(g, f, c - w / 2, sill, c + w / 2, t - 0.12, D - 0.02, D + 0.04, 'lrtb'); g.use(GL.lobby); for (const s of [-1, 1]) sheet(g, f, rect(c + s * w * 0.25 - w * 0.17, sill + 1.05, c + s * w * 0.25 + w * 0.17, t - 0.35), [], D + 0.06); g.use(IRON); slab(g, f, c - 0.02, sill, c + 0.02, t - 0.12, D + 0.04, D + 0.07, 'tb'); g.use(STONE); slab(g, f, c - w / 2, t - 0.14, c + w / 2, t + 0.08, D, D + 0.12, 'lr'); sheet(g, f, lancet(c, w, t - 0.05, t, 0.5, 6), [], D); g.use(CH.honeystone); hoop(g, f, c, t + 0.1, w * 0.16, w * 0.24, D + 0.1, 10, D);
  g.use(STONE); for (const [a, b, d] of [[0, 0.17, 0.05], [0.17, wide, 0.14]] as const) hoop(g, f, c, t, w / 2 + a, w / 2 + b, d, 14, 0, 0, Math.PI); for (const s of [-1, 1]) { const u = c + s * (w / 2 + wide / 2); slab(g, f, u - wide / 2, 0, u + wide / 2, sill + 0.35, 0, 0.16, 'b'); slab(g, f, u - wide / 2, sill + 0.35, u + wide / 2, t - 0.25, 0, 0.05, 'tb'); slab(g, f, u - wide / 2 - 0.04, t - 0.25, u + wide / 2 + 0.04, t, 0, 0.2, ''); for (const e of [-0.12, 0.12]) { const p = f.p(u + e, 0, 0.09); g.cylinder([p[0], sill + 0.35, p[2]], [p[0], t - 0.25, p[2]], 0.055, 0.055, 6, false); } }
  steps(g, f, c - w / 2 - wide, c + w / 2 + wide, 0, Math.max(1, Math.round(sill / 0.16)), sill / Math.max(1, Math.round(sill / 0.16)), 0.32, 0.17); g.quad(f.p(c - w / 2, sill, 0.17), f.p(c + w / 2, sill, 0.17), f.p(c + w / 2, sill, D), f.p(c - w / 2, sill, D));
}
/** Opening in the wall for a doorway. */
const gap = (c: number, w: number, sill: number, t: number): Op => op(c, w, sill, t, { k: 0.5, r: 0, open: true, deep: 0.42, sill: false });

function hall(g: Geo, hi: boolean): void {
  const f = F(-HX, 0, HX, 0), m = HX, S = 0.48, doors = [-2.75, 0, 2.75], ops: Op[] = [...doors.map((d) => gap(m + d, 1.65, S, 3.35)), ...pair(m, 6.75, 8.35), ...[-1, 1].flatMap((s) => [...pair(m + s * 6, 2.3, 3.55, 0.5), gap(m + s * 10.6, 1.15, S, 3), op(m + s * 10.6, 0.95, 6.75, 8.5, { k: 0.5, r: 0.24, deep: 0.3, x: [0.5], n: 2 })])];
  stonewall(g, hi, f, T, [0, HALL], ops); dress(g, hi, f, HALL, [5.45, 10.35], [...[-10.6, 0, 10.6].map((d): [number, number] => d ? [m + d - 1, m + d + 1] : [m - 4.05, m + 4.05])]); for (const d of doors) portal(g, hi, f, m + d, 1.65, S, 3.35, 0.5); for (const s of [-1, 1]) { portal(g, hi, f, m + s * 10.6, 1.15, S, 3, 0.36); teeth(g, hi, f, s < 0 ? 0 : f.len, -s, FOOT, 10.35); teeth(g, hi, f, m + s * 8.6, s, FOOT, 10.35); disc(g, hi, f, m + s * 6, 8.1, 0.5); if (hi) balcony(g, f, m + s * 10.6, 1.9, 6.55, true); }
  twin(g, hi, f, m, 6.75, 8.35); g.use(STONE); if (hi) { hoop(g, f, m, 8.75, 1.05, 1.25, 0.1, 12, 0, 0, Math.PI); balcony(g, f, m, 2.7, 6.5, false); g.use(STONE); for (const s of [-1, 1]) slab(g, f, m + s * 1.15 - 0.1, 6.5, m + s * 1.15 + 0.1, 8.8, 0, 0.1, 'b'); } slab(g, f, m - 0.75, 10.57, m + 0.75, HALL + 0.45, hi ? -0.3 : 0, 0.1, hi ? '' : 'b'); if (hi) { g.use(CH.honeystone); hoop(g, f, m, 11.45, 0.36, 0.5, 0.15, 12, 0.1); slab(g, f, m - 0.05, 11.05, m + 0.05, 11.85, 0.1, 0.14); slab(g, f, m - 0.4, 11.4, m + 0.4, 11.5, 0.1, 0.14); }
  for (const s of [-1, 1]) { const w = s < 0 ? F(-HX, -31.6, -HX, 0) : F(HX, 0, HX, -31.6); stonewall(g, hi, w, T, [LINK - 0.1, HALL]); dress(g, hi, w, HALL, [], [[0, w.len]]); g.use(BRICK); sheet(g, w, rect(s < 0 ? w.len + ZL : 0, 0, s < 0 ? w.len : -ZL, LINK)); }
  g.use(M.asphalt); g.cap(ringRect(-HX, -31.6, HX, -0.1), HALL - 0.45);
  // low hipped roof of copper, flat on top
  const lo = ringRect(-9.66, -31.4, 9.66, -0.6), up = ringRect(-5.4, -31.4, 5.4, -4.7), y0 = HALL - 0.44, y1 = 14.3; for (let i = 0; i < 3; i++) { const p = (r: number[], k: number, y: number): V3 => [r[(k % 4) * 2]!, y, r[(k % 4) * 2 + 1]!]; slope(g, hi, p(lo, i, y0), p(lo, i + 1, y0), p(up, i + 1, y1), p(up, i, y1), CH.copper, { seams: 0.9, seam: CH.copper }); } g.use(CH.copper); g.cap(up, y1);
}
/** Between hall and tower: three round-arched windows two storeys high under a slate roof. */
function link(g: Geo, hi: boolean, s: number): void {
  const a = s < 0 ? -TA : HX, b = s < 0 ? -HX : TA, f = F(a, ZL, b, ZL), m = f.len / 2, cs = [-3, 0, 3].map((e) => m + e - s * 0.5), ops = cs.flatMap((c) => [op(c, 2.3, 2.1, 5, { n: 3, x: [0.62], r: 0, sill: true, lite: true, deep: 0.3 }), op(c, 2.3, 6.1, 7.85, { k: 0.5, n: 3, r: 0.26, plain: true, deep: 0.3, sill: false, x: [0.5], lite: true })]);
  stonewall(g, hi, f, T, [0, LINK], ops); dress(g, hi, f, LINK, [9.55]); g.use(STONE); for (const c of cs) { slab(g, f, c - 1.35, 5.05, c + 1.35, 6.05, 0, 0.07, hi ? '' : 'lrtb'); if (hi) { g.use(CH.honeystone); for (const e of [-0.75, 0, 0.75]) hoop(g, f, c + e, 5.55, 0.17, 0.26, 0.1, 8, 0.07); g.use(STONE); slab(g, f, c - 1.35, 2.1, c - 1.17, 5.05, 0, 0.05, 'tb'); slab(g, f, c + 1.17, 2.1, c + 1.35, 5.05, 0, 0.05, 'tb'); } } disc(g, hi, f, s < 0 ? f.len - 1.15 : 1.15, 7.2, 0.42); if (hi) for (const c of cs) { g.use(GL.dim); sheet(g, f, rect(c - 0.6, 0.55, c + 0.6, 1.25), [], 0.09); }
  g.use(M.asphalt); g.cap(ringRect(a, -15.4, b, ZL - 0.1), LINK - 0.3); g.cap(s < 0 ? ringRect(-17.2, -30.2, -HX, -15.4) : ringRect(HX, -30.2, 17.2, -15.4), LINK - 0.3); const y = LINK - 0.28, r = 12.35, z0 = ZL - 0.45, z1 = -11.6, zm = (z0 + z1) / 2; slope(g, hi, [a, y, z0], [b, y, z0], [b, r, zm], [a, r, zm], CH.slate, { gutter: CH.lead }); slope(g, hi, [b, y, z1], [a, y, z1], [a, r, zm], [b, r, zm], CH.slate);
}
function tower(g: Geo, hi: boolean, s: number): void {
  const x0 = s < 0 ? -TB : TA, x1 = s < 0 ? -TA : TB, m = (x1 - x0) / 2; Face.ring(ringRect(x0, -5.05, x1, 0)).forEach((f, i) => {
    const front = i === 1, out = i === (s < 0 ? 0 : 2), v0 = i === 3 ? WING - 0.5 : 0, tall = op(m, 0.62, 10, 12.2, { k: 0.5, r: 0.2, plain: true, deep: 0.3, x: [0.5], lite: true }), ops: Op[] = i === 3 ? [] : front ? [gap(m, 1.55, 0.48, 3.3), ...pair(m, 6.6, 8.1, 0.6), tall] : out ? [tall] : [tall];
    stonewall(g, hi, f, T, [v0, STRING], ops); g.use(PALE); sheet(g, f, rect(0, Math.max(v0, STRING), f.len, EAVE)); g.use(STONE); slab(g, f, -0.08, STRING, f.len + 0.08, STRING + 0.24, 0, 0.1, hi ? 'lr' : 'lrtb'); slab(g, f, -0.08, EAVE - 0.2, f.len + 0.08, EAVE, 0, 0.12, hi ? 'lr' : 'lrtb'); disc(g, hi, f, m, 15.75, 0.42); if (i === 3) return;
    g.use(STONE); if (v0 === 0) { if (front) { slab(g, f, 0, 0, m - 1.35, FOOT, 0, 0.08, hi ? 'b' : 'lrtb'); slab(g, f, m + 1.35, 0, f.len, FOOT, 0, 0.08, hi ? 'b' : 'lrtb'); } else slab(g, f, 0, 0, f.len, FOOT, 0, 0.08, hi ? 'b' : 'lrtb'); slab(g, f, 0, 5.85, f.len, 6.05, 0, 0.08, hi ? 'lr' : 'lrtb'); } if (hi) { corbels(g, f, 0.7, f.len - 0.7, 13.55, 0.52, STONE, { d: 0.14, h: 0.55, round: true }); balcony(g, f, m, 1.15, 9.85, true); }
    if (front) { portal(g, hi, f, m, 1.55, 0.48, 3.3, 0.55); twin(g, hi, f, m, 6.6, 8.1); teeth(g, hi, f, 0, 1, FOOT, 5.85); teeth(g, hi, f, f.len, -1, FOOT, 5.85); if (hi) { g.use(STONE); hoop(g, f, m, 8.45, 0.95, 1.12, 0.09, 12, 0, 0, Math.PI); } } else { teeth(g, hi, f, out === (s < 0) ? f.len : 0, out === (s < 0) ? -1 : 1, FOOT, 5.85); if (out && hi) { g.use(CH.oak); slab(g, f, m - 0.55, 0.15, m + 0.55, 2.5, 0.08, 0.14, 'b'); } }
  });
  const o = 0.14, c: V3 = [(x0 + x1) / 2, TIP, -2.52], r = ringRect(x0 - o, -5.05 - o, x1 + o, o); g.use(CH.slate); for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; facet(g, null, [r[i * 2]!, EAVE - 0.02, r[i * 2 + 1]!], [r[k * 2]!, EAVE - 0.02, r[k * 2 + 1]!], c); }
}
/** Classrooms: three storeys of wide steel windows over a cellar, round the whole back. */
function wings(g: Geo, hi: boolean): void {
  const ring: V2[] = [[-WX, -51.4], [-WX, ZW], [-TA, ZW], [-TA, -15.3], [-17.1, -15.3], [-17.1, -30.1], [17.1, -30.1], [17.1, -15.3], [TA, -15.3], [TA, ZW], [WX, ZW], [WX, -62.5], [-3.36, -62.5], [-3.36, -44.1], [-26.37, -44.1], [-26.37, -51.4]], rows = [[3, 5.6], [7.1, 9.6], [11.1, 13.4]] as const;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!, f = F(p[0], p[1], q[0], q[1]), street = i === 0 || i === 10, front = i === 1 || i === 9, low = (i >= 2 && i <= 8) || (i >= 12 && i <= 14), v0 = low ? LINK - 0.4 : 0, ops: Op[] = []; if (street || i === 11 || i === 15) { const n = Math.round(f.len / 5.6), w = f.len / n; for (let k = 0; k < n; k++) for (const [v, t] of rows) ops.push(op((k + 0.5) * w, 3.9, v, t, { n: 4, x: [0.6], r: 0, sill: false, lite: true })); } else if (low && f.len > 6) { const n = Math.round(f.len / 5.6), w = f.len / n; for (let k = 0; k < n; k++) ops.push(op((k + 0.5) * w, 3.6, 11.1, 13.4, { n: 3, x: [0.6], r: 0, sill: false, lite: true })); }
    stonewall(g, hi, f, T, [v0, WING], ops); dress(g, hi, f, WING, low ? [STRING] : street || front ? [2.78, 6.86, STRING] : [STRING], low ? [[0, f.len]] : []); if (hi && street) { const n = Math.round(f.len / 5.6), w = f.len / n; g.use(GL.dim); for (let k = 0; k < n; k++) for (const e of [-1, 1]) sheet(g, f, rect((k + 0.5) * w + e - 0.7, 0.5, (k + 0.5) * w + e + 0.7, 1.2), [], 0.09); }
  }); g.use(M.asphalt); g.cap(ring.flat(), WING - 0.65);
  // lower blocks at the back
  for (const [x0, z0, x1, z1, skip] of [[-26.37, -66.4, 4.3, -44.1, [1]], [4.3, -73.2, 30.3, -62.5, [0, 1]], [-1.6, -76.5, 4.3, -66.4, [1]]] as const) { Face.ring(ringRect(x0, z0, x1, z1)).forEach((f, i) => { if ((skip as readonly number[]).includes(i)) return; const n = Math.floor(f.len / 5.6), ops: Op[] = []; for (let k = 0; k < n; k++) for (const [v, t] of rows.slice(0, 2)) ops.push(op(((k + 0.5) * f.len) / n, 3.4, v, t, { n: 3, x: [0.6], r: 0, sill: false, lite: true })); stonewall(g, hi, f, T, [0, 10.5], ops); dress(g, hi, f, 10.5); }); g.use(M.asphalt); g.cap(ringRect(x0, z0, x1, z1), 10); }
  if (hi) { g.use(L.panelGrey); g.box(28, WING + 0.5, -30, 4, 2.2, 6, 'y'); g.box(-29, WING + 0.4, -34, 3, 2, 5, 'y'); }
}
function build(hi: boolean): Geo { const g = new Geo(); wings(g, hi); hall(g, hi); for (const s of [-1, 1]) { link(g, hi, s); tower(g, hi, s); } if (hi) flagOnPole(g, -9.5, 0, 13.5, 11, 1.1, [1, 0], 'canada'); return clean(g); }

const lights: PropLight[] = [[0, 0], [-29.18, 0], [29.18, 0]].map(([x]) => ({ pos: [x!, 5.2, 1.7], color: [1, 0.82, 0.56], intensity: 7, range: 8 }));
export const harbordCollegiate: LandmarkDef = {
  id: 'harbord-collegiate', name: 'Harbord Collegiate Institute', blurb: 'A public high school since 1892. Its pupils have come from every land that ever sent people to this part of the city.', x: OX, z: OZ, yaw: YAW,
  clear: [W([-39.6, -52, -39.6, 0.2, 39.6, 0.2, 39.6, -63, 30.5, -73.5, 4.4, -76.7, -1.8, -76.7, -26.5, -66.6])], view: lookFrom(-2070, -2214, -2100, -2252),
  build: () => ({ geo: build(true), far: build(false), lights, solid: [W([-WX, -51.4, -WX, ZW, -TB, ZW, -TB, 0, -TA, 0, -TA, ZL, -HX, ZL, -HX, 0, HX, 0, HX, ZL, TA, ZL, TA, 0, TB, 0, TB, ZW, WX, ZW, WX, -62.5, 30.3, -62.5, 30.3, -73.2, 4.3, -73.2, 4.3, -76.5, -1.6, -76.5, -1.6, -66.4, -26.37, -66.4, -26.37, -51.4])] }),
};
