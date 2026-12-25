/**
 * John Street Roundhouse, built 1929 to 1931 for the locomotives of the Canadian Pacific: thirty-two stalls in a ring around a turntable of
 * 120 feet. Now a brewery (stalls 1 to 11), the railway museum (12 to 22) and a games hall (23 to 32). The ring keeps to the City's survey:
 * brick outside with a wall of small panes in every bay, black timber doors towards the yard, a raised ring of windows above both.
 * The turntable lies in a real pit; its bridge can be walked on. Trains, coal tower and water tower stand in railway-park.ts.
 */
import { Geo, rng, type M4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { TUBS, TUB_H, TURNTABLE } from './beds.ts';
import { Face, arch, beam, ccw, circle, clean, lerp, lookFrom, rect, ringCircle, sheet, shift, slab, sweep, v3 } from './kit.ts';
import { letters } from './letters.ts';
import { Emit, GL, L, M } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

/** Pivot of the turntable, height of the pavement. */
export const OX = TURNTABLE.x, OZ = TURNTABLE.z; const Y = 0.15, D = Math.PI / 180;

const paint = (n: string, c: [number, number, number], rough = 0.6, metal = 0) => defineMaterial(`lm.rh.${n}`, { color: c, rough, metal });
const BRICK = defineMaterial('lm.rh.brick', { color: [0.385, 0.235, 0.19], rough: 0.88, tex: 'brick_red' }), STONE = defineMaterial('lm.rh.lintel', { color: [0.62, 0.59, 0.53], rough: 0.85, tex: 'concrete' }), COPE = defineMaterial('lm.rh.coping', { color: [0.42, 0.4, 0.38], rough: 0.85 });
const BOARD = defineMaterial('lm.rh.board', { color: [0.2, 0.185, 0.172], rough: 0.72, tex: 'wood_planks' }), BLACK = paint('black', [0.085, 0.08, 0.078], 0.55), SASH = paint('sash', [0.11, 0.108, 0.106], 0.5, 0.2), ROOF = defineMaterial('lm.rh.roof', { color: [0.165, 0.17, 0.18], rough: 0.86 }), SEAM = paint('seam', [0.115, 0.12, 0.128], 0.8);
const PAVE = defineMaterial('lm.rh.pavers', { color: [0.42, 0.365, 0.335], rough: 0.86, tex: 'pavers_brick' }), RAILS = paint('rail', [0.3, 0.255, 0.225], 0.42, 0.7), GROOVE = paint('groove', [0.07, 0.065, 0.06], 0.95);
const PIT = defineMaterial('lm.rh.pit', { color: [0.53, 0.5, 0.45], rough: 0.92, tex: 'concrete_wall' }), GRAVEL = defineMaterial('lm.rh.gravel', { color: [0.4, 0.365, 0.315], rough: 0.95, tex: 'roof_gravel' }), PLANK = defineMaterial('lm.rh.plank', { color: [0.43, 0.405, 0.375], rough: 0.9, tex: 'wood_planks' }), MOSS = defineMaterial('lm.rh.moss', { color: [0.3, 0.285, 0.11], rough: 0.95, tex: 'grass' });
const RED = paint('red', [0.5, 0.035, 0.05]), YELLOW = paint('yellow', [0.86, 0.58, 0.05]), WHITE = paint('white', [0.88, 0.88, 0.86]), CREAM = defineMaterial('lm.rh.cream', { color: [0.9, 0.86, 0.74], rough: 0.5, emissive: [1, 0.86, 0.62], emit: 1.6, channel: Emit.Night }), CEDAR = defineMaterial('lm.rh.cedar', { color: [0.46, 0.31, 0.19], rough: 0.8, tex: 'wood_planks' }), BLUE = paint('blue', [0.05, 0.17, 0.42]);
const BULB = defineMaterial('lm.rh.bulb', { color: [0.95, 0.9, 0.78], rough: 0.3, emissive: [1, 0.76, 0.42], emit: 9, channel: Emit.Night, noSnow: true });

// ---- plan
const R0 = 36.4, RC = 49, RD = 61;
interface Stall { a0: number; a1: number; n: number; R: number }
/** Angles in degrees from east over south, as the numbers over the doors run. */
export const STALLS: Stall[] = [[0.95, 6.664, 11], [74.25, 6.76, 11], [148.6, 6.6, 10]].flatMap(([a, p, c], s) => Array.from({ length: c! }, (_, i) => ({ a0: a! + p! * i, a1: a! + p! * (i + 1), n: s * 11 + i + 1, R: s === 2 ? 76.7 : 73.5 })));
const A0 = STALLS[0]!.a0, A1 = STALLS[31]!.a1;
const at = (r: number, a: number, y: number): V3 => [Math.cos(a * D) * r, y, Math.sin(a * D) * r], xz = (r: number, a: number): V2 => [Math.cos(a * D) * r, Math.sin(a * D) * r];
const face = (r: number, a0: number, a1: number): Face => { const p = xz(r, a0), q = xz(r, a1); return Face.from(p[0], p[1], q[0], q[1], Y); };
/** Ring segment seen from above; with `below` as a ceiling. */
const sector = (g: Geo, r0: number, y0: number, r1: number, y1: number, a0: number, a1: number, below = false): void => { const p = at(r0, a0, y0), q = at(r0, a1, y0), r = at(r1, a1, y1), s = at(r1, a0, y1), uv = (e: V3): V2 => [e[0], e[2]]; if (below) g.quad(s, r, q, p, [uv(s), uv(r), uv(q), uv(p)]); else g.quad(p, q, r, s, [uv(p), uv(q), uv(r), uv(s)]); };
/** Flat bar on a face: glazing bars that nobody sees from the side. */
const bar = (g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number) => g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d));

/** Heights of the roofs above the pavement: eaves of the yard side, foot and top of the raised ring, its ridge, eaves outside. */
const EAVE = 6.55, FOOT = 7.2, TOP = 9.5, RIDGE = 9.95, OUT = 5.75;
/** Height of the roof at a distance from the pivot. */
const roofAt = (r: number, R: number): number => (r < RC ? lerp(EAVE, FOOT, (r - R0) / (RC - R0)) : r < 55 ? lerp(TOP, RIDGE, (r - RC) / 6) : r < RD ? lerp(RIDGE, TOP, (r - 55) / 6) : lerp(FOOT + 0.15, OUT, (r - RD) / (R - RD)));

// ---- windows of small panes
/** `cols` sashes with `n` panes across and `m` up in each; a stouter bar at `mid` (0..1). */
function panes(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, glass: number, cols: number, n: number, m: number, mid: number, hi: boolean): void {
  g.use(glass); g.quad(f.p(u0, v0, -0.16), f.p(u1, v0, -0.16), f.p(u1, v1, -0.16), f.p(u0, v1, -0.16)); if (!hi) return; const w = (u1 - u0) / cols;
  g.use(SASH); for (let i = 0; i <= cols; i++) { const u = u0 + i * w; slab(g, f, Math.max(u0, u - 0.07), v0, Math.min(u1, u + 0.07), v1, -0.16, -0.04, 'tb'); } bar(g, f, u0, v0, u1, v0 + 0.09, -0.06); bar(g, f, u0, v1 - 0.09, u1, v1, -0.06); if (mid) bar(g, f, u0, lerp(v0, v1, mid) - 0.05, u1, lerp(v0, v1, mid) + 0.05, -0.09);
  for (let j = 1; j < m; j++) { const v = lerp(v0, v1, j / m); if (!mid || Math.abs(j / m - mid) > 0.02) bar(g, f, u0, v - 0.016, u1, v + 0.016, -0.14); } for (let i = 0; i < cols; i++) for (let k = 1; k < n; k++) { const u = u0 + w * (i + k / n); bar(g, f, u - 0.016, v0, u + 0.016, v1, -0.137); }
}

/** Sides and head of an opening, from the wall back to the pane. */
function jambs(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number, head = true): void { const q = (a: V2, b: V2) => g.quad(f.p(a[0], a[1], 0), f.p(b[0], b[1], 0), f.p(b[0], b[1], d), f.p(a[0], a[1], d)); q([u1, v0], [u1, v1]); if (head) q([u1, v1], [u0, v1]); q([u0, v1], [u0, v0]); }
/** Glazed double door of flat stiles: glass, frame, rail at the bottom, one stile in the middle, two pulls. */
function pair(g: Geo, f: Face, u0: number, u1: number, h: number, transom: number, hi = true): void {
  g.use(GL.lobby); bar(g, f, u0, 0, u1, h, -0.06); if (!hi) return; const top = h - transom, m = (u0 + u1) / 2; g.use(SASH); for (const [a, b] of [[u0, u0 + 0.09], [m - 0.07, m + 0.07], [u1 - 0.09, u1]] as const) bar(g, f, a, 0, b, h, 0); bar(g, f, u0, 0, u1, 0.24, 0.002); bar(g, f, u0, h - 0.08, u1, h, 0.002); if (transom) bar(g, f, u0, top - 0.05, u1, top + 0.05, 0.002); g.use(M.steel); for (const e of [-0.12, 0.12]) slab(g, f, m + e - 0.016, 0.85, m + e + 0.016, 1.3, 0.02, 0.055);
}

type Look = 'shut' | 'open' | 'glass' | 'museum';
/** What each stall shows to the yard, 1 to 32. */
const LOOK: Look[] = ['shut', 'open', 'open', 'shut', 'shut', 'shut', 'open', 'open', 'shut', 'shut', 'shut', 'shut', 'shut', 'shut', 'shut', 'shut', 'museum', 'glass', 'shut', 'glass', 'glass', 'glass', ...Array.from({ length: 10 }, (): Look => 'open')];

function yardSide(g: Geo, hi: boolean): void {
  for (const s of STALLS) {
    const f = face(R0, s.a0, s.a1), W = f.len, look = LOOK[s.n - 1]!, u0 = 0.32, u1 = W - 0.32, h = 5; if (!hi) { g.use(look === 'museum' ? RED : look === 'shut' ? BOARD : GL.dim); sheet(g, f, rect(0, 0, W, h), [], -0.4); g.use(BOARD); sheet(g, f, rect(0, h, W, EAVE), [], -0.02); continue; } // coarse walls stay behind the fine doors: light rays hit them
   
    g.use(BOARD); sheet(g, f, rect(0, h, W, EAVE - 0.3)); sheet(g, f, rect(0, 0, u0, h)); sheet(g, f, rect(u1, 0, W, h)); g.use(BLACK); slab(g, f, W - 0.17, 0, W + 0.17, EAVE - 0.62, 0, 0.16, 'tb'); slab(g, f, u0 - 0.06, h, u1 + 0.06, h + 0.16, 0, 0.09); for (const e of [0, 1]) slab(g, f, e ? u1 : u0 - 0.1, 0, e ? u1 + 0.1 : u0, h, 0, 0.07, 'tb');
    letters(g, f, 'sans', String(s.n), W / 2, h + 0.32, 0.44, { center: true, d: 0.012, face: WHITE, tol: 0.03 });
    /** A door leaf of upright boards with three ledges and a brace, on the plane of `q`. */
    const leaf = (q: Face, a: number, b: number, up: boolean) => { g.use(BOARD); slab(g, q, a, 0.05, b, h - 0.03, 0, 0.06); g.use(BLACK); for (const v of [0.35, 2.5, 4.55]) slab(g, q, a + 0.03, v, b - 0.03, v + 0.2, 0.06, 0.11, 'lr'); const [x, y] = up ? [a + 0.12, b - 0.12] : [b - 0.12, a + 0.12]; for (const [p, r] of [[0.55, 2.5], [2.7, 4.55]] as const) { const c = [q.p(x, p, 0.085), q.p(y, r, 0.085)] as const; const k = v3.scale(v3.cross(q.n, v3.norm(v3.sub(c[1], c[0]))), 0.085); g.quad(v3.sub(c[0], k), v3.sub(c[1], k), v3.add(c[1], k), v3.add(c[0], k)); } };
    const mid = W / 2;
    if (look === 'shut') { g.use(BLACK); sheet(g, f, rect(u0, 0, u1, h), [], -0.12); leaf(f, u0 + 0.01, mid - 0.012, true); leaf(f, mid + 0.012, u1 - 0.01, false); g.use(M.steelDark); slab(g, f, mid - 0.2, 1.15, mid + 0.2, 1.21, 0.06, 0.12); continue; }
    if (look === 'museum') {
      g.use(RED); sheet(g, f, rect(u0, 0, u1, h), [rect(mid - 0.62, 0, mid + 0.62, 2.5)], 0.02); g.use(YELLOW); slab(g, f, mid - 0.74, 0, mid - 0.62, 2.62, -0.05, 0.09); slab(g, f, mid + 0.62, 0, mid + 0.74, 2.62, -0.05, 0.09); slab(g, f, mid - 0.62, 2.5, mid + 0.62, 2.62, -0.05, 0.09, 'lr'); sheet(g, f, rect(mid - 0.62, 0, mid + 0.62, 2.5), [rect(mid - 0.4, 1.05, mid + 0.4, 2.3)], -0.04); g.use(GL.lobby); sheet(g, f, rect(mid - 0.4, 1.05, mid + 0.4, 2.3), [], -0.05); g.use(M.steel); slab(g, f, mid + 0.46, 0.95, mid + 0.5, 1.35, -0.04, 0.03);
      // shield with a track running up it, our own drawing
      const sh = (k: number): V2[] => ([[-0.5, 1.15], [-0.25, 1.05], [0, 1.18], [0.25, 1.05], [0.5, 1.15], [0.5, 0.45], [0.33, 0.12], [0, -0.08], [-0.33, 0.12], [-0.5, 0.45]] as V2[]).map(([x, y]) => [mid + x * k, 3.72 + (y - 0.55) * k]); g.use(WHITE); sheet(g, f, sh(0.86), [], 0.03); g.use(RED); sheet(g, f, sh(0.76), [], 0.036); g.use(WHITE); for (const e of [-1, 1]) { sheet(g, f, [[mid + e * 0.24 - 0.025, 3.5], [mid + e * 0.24 + 0.025, 3.5], [mid + e * 0.07 + 0.018, 4.12], [mid + e * 0.07 - 0.018, 4.12]], [], 0.042); } for (let k = 0; k < 5; k++) { const w = 0.3 - k * 0.045, v = 3.55 + k * 0.13; sheet(g, f, rect(mid - w, v, mid + w, v + 0.032), [], 0.045); }
      letters(g, f, 'sans', 'Toronto Railway Museum', mid, 2.86, 0.2, { center: true, d: 0.03, face: WHITE, tol: 0.035 }); continue;
    }
    // glazed screen set back in the doorway; the old leaves of the breweries and the games hall stand open beside it
    const q = f.sub(u0, u1, 0, -0.2), w = q.len, big = look === 'glass'; g.use(BLACK); jambs(g, f, u0, 0, u1, h, -0.36);
    panes(g, q, 0, big ? 2.75 : 2.55, w, h, s.n > 22 ? GL.warm : GL.dim, big ? 3 : 4, big ? 1 : 2, big ? 2 : 4, 0, true); const m = w / (big ? 3 : 4), k = big ? m : m; panes(g, q, 0, 0, k, big ? 2.75 : 2.55, GL.dim, 1, big ? 1 : 2, big ? 2 : 4, 0, true); panes(g, q, w - k, 0, w, big ? 2.75 : 2.55, GL.dim, 1, big ? 1 : 2, big ? 2 : 4, 0, true);
    pair(g, q.sub(k, w - k, 0, -0.08), 0, w - 2 * k, big ? 2.75 : 2.55, 0.35);
    if (!big) for (const e of [0, 1]) { const u = e ? u1 + 0.02 : u0 - 0.02, o = f.p(u, 0, 0.08), r: V3 = e ? [f.nx, 0, f.nz] : [f.nx, 0, f.nz], F = e ? new Face([o[0] + r[0] * 1.72, Y, o[2] + r[2] * 1.72], -f.nx, -f.nz, 1.72) : new Face([o[0], Y, o[2]], f.nx, f.nz, 1.72); leaf(F, 0, 1.7, !e); g.use(BOARD); sheet(g, F.back(0), rect(0.02, 0.05, 1.72, h - 0.03)); }
  }
  // eaves with a gutter over the doors
  const p = [...STALLS.map((s) => xz(R0, s.a0)), xz(R0, A1)].flat(); g.use(BLACK); sweep(g, p, false, hi ? [[0, EAVE - 0.5], [0.14, EAVE - 0.5], [0.14, EAVE - 0.34], [0.48, EAVE - 0.2], [0.5, EAVE + 0.04], [0, EAVE + 0.04]] : [[0, EAVE - 0.4], [0.5, EAVE - 0.2], [0.5, EAVE + 0.03], [0, EAVE + 0.04]], Y);
}

/** The raised ring: a band of windows towards the yard and one outwards. */
function monitor(g: Geo, hi: boolean): void {
  for (const s of STALLS) for (const inner of [true, false]) {
    const f = inner ? face(RC, s.a0, s.a1) : face(RD, s.a1, s.a0), W = f.len, v0 = FOOT - 0.05, a = v0 + 0.42, b = TOP - 0.38; const z = hi ? 0 : -0.03; g.use(BLACK); sheet(g, f, rect(0, v0, W, a), [], z); sheet(g, f, rect(0, b, W, TOP + 0.05), [], z); g.use(inner ? GL.dim : GL.dark); bar(g, f, 0, a, W, b, -0.07 + z); if (!hi) continue;
    const n = inner ? 4 : 5; g.use(SASH); slab(g, f, 0, a, 0.2, b, -0.07, 0.03, 'tbl'); for (let i = 1; i < n; i++) bar(g, f, (i / n) * W - 0.055, a, (i / n) * W + 0.055, b, -0.03); for (const v of [0.34, 0.67]) bar(g, f, 0, lerp(a, b, v) - 0.018, W, lerp(a, b, v) + 0.018, -0.045); if (inner) for (let i = 0; i < n; i++) for (const k of [1, 2]) { const u = ((i + k / 3) / n) * W; bar(g, f, u - 0.014, a, u + 0.014, b, -0.05); }
  }
}

function roofs(g: Geo, hi: boolean): void {
  g.use(ROOF); for (const s of STALLS) { const y = (r: number) => Y + roofAt(r, s.R); sector(g, R0 - 0.46, Y + EAVE + 0.05, RC, Y + FOOT, s.a0, s.a1); sector(g, RC - 0.5, Y + TOP + 0.02, 55, y(55), s.a0, s.a1); sector(g, 55, y(55), RD + 0.5, Y + TOP + 0.02, s.a0, s.a1); sector(g, RD, Y + FOOT + 0.15, s.R + 0.45, Y + OUT + 0.02, s.a0, s.a1); }
  const inner = [...STALLS.map((s) => xz(RC, s.a0)), xz(RC, A1)].flat(), outer = [xz(RD, A1), ...STALLS.map((s) => xz(RD, s.a0)).reverse()].flat(); g.use(BLACK); for (const p of [inner, outer]) sweep(g, p, false, [[0, TOP - 0.12], [0.5, TOP - 0.12], [0.5, TOP + 0.03], [0, TOP + 0.04]], Y);
  for (const [from, to] of [[0, 22], [22, 32]] as const) { const l = STALLS.slice(from, to), R = l[0]!.R, p = [xz(R, l[l.length - 1]!.a1), ...l.map((s) => xz(R, s.a0)).reverse()].flat(); sweep(g, p, false, hi ? [[-0.18, OUT - 0.42], [0.32, OUT - 0.42], [0.46, OUT - 0.24], [0.46, OUT + 0.02], [0, OUT + 0.05]] : [[0, OUT - 0.42], [0.46, OUT + 0.02]], Y); }
  if (!hi) return;
  g.use(SEAM); for (const s of STALLS) { for (const r of [40.5, 45]) sector(g, r, Y + roofAt(r, s.R) + 0.012, r + 0.09, Y + roofAt(r + 0.09, s.R) + 0.012, s.a0, s.a1); for (const r of [64.5, 68.8]) sector(g, r, Y + roofAt(r, s.R) + 0.016, r + 0.09, Y + roofAt(r + 0.09, s.R) + 0.016, s.a0, s.a1); }
  // round ventilators
  const cowl = (r: number, a: number, k: number) => { const [x, z] = xz(r, a), y = Y + roofAt(r, 75); g.use(SEAM); g.lathe(x, z, [[0.42 * k, y - 0.1], [0.42 * k, y + 0.7 * k], [0.72 * k, y + 0.78 * k], [0.72 * k, y + 1.08 * k], [0.02, y + 1.36 * k]], 7); }; for (const [r, a, k] of [[55, 8, 1], [55, 27, 1], [55, 47, 1.1], [55, 66, 1], [55, 88, 1], [55, 107, 1.1], [55, 126, 1], [55, 158, 1], [55, 178, 1.1], [55, 199, 1], [67, 18, 0.8], [68, 57, 0.8], [67, 97, 0.8], [68, 135, 0.8], [68, 205, 0.8], [43, 170, 0.8]] as const) cowl(r, a, k);
  // brick fire walls cut the ring in three
  for (const a of [74.25, 148.6]) for (const [r0, r1] of [[R0 - 0.5, RC - 0.4], [RC - 0.55, RD + 0.55], [RD + 0.4, a > 100 ? 76.9 : 73.7]] as const) { const p = xz(r0, a), q = xz(r1, a), t = 0.2, n = Math.max(1, Math.round((r1 - r0) / 6)), f = Face.from(p[0], p[1], q[0], q[1], Y), h = (u: number) => roofAt(Math.min(75, Math.max(R0, r0 + u)), 73.5) + 0.62, foot = (u: number) => h(u) - 1.2; for (const s of [f, f.back()]) { g.use(BRICK); const e = s === f ? 0 : 1, H = (u: number) => (e ? h(f.len - u) : h(u)), l: V2[] = []; for (let i = 0; i <= n; i++) l.push([(i / n) * f.len, H((i / n) * f.len)]); sheet(g, s, [[0, e ? foot(f.len) : foot(0)], [f.len, e ? foot(0) : foot(f.len)], ...l.reverse()], [], t); } g.use(COPE); for (let i = 0; i < n; i++) { const a2 = (i / n) * f.len, b = ((i + 1) / n) * f.len; g.quad(f.p(a2, h(a2) + 0.03, t + 0.05), f.p(b, h(b) + 0.03, t + 0.05), f.p(b, h(b) + 0.03, -t - 0.05), f.p(a2, h(a2) + 0.03, -t - 0.05)); } g.use(BRICK); g.quad(f.p(0, foot(0), -t), f.p(0, foot(0), t), f.p(0, h(0), t), f.p(0, h(0), -t)); g.quad(f.p(f.len, foot(f.len), t), f.p(f.len, foot(f.len), -t), f.p(f.len, h(f.len), -t), f.p(f.len, h(f.len), t)); }
}

/** Brick outside: a broad window over a low wall in every bay, double piers between them. The annex hides six bays. */
function outside(g: Geo, hi: boolean): void {
  const lit = rng(3); for (const s of STALLS) {
    if (s.n >= 23 && s.n <= 28) continue; const f = face(s.R, s.a1, s.a0), W = f.len, p = 0.98, sill = 1.42, head = OUT - 0.42, glass = lit() < 0.5 ? GL.dim : GL.dark; g.use(BRICK); if (!hi) { sheet(g, f, rect(0, 0, W, sill), [], -0.02); sheet(g, f, rect(0, sill, p, head), [], -0.02); sheet(g, f, rect(W - p, sill, W, head), [], -0.02); g.use(glass); sheet(g, f, rect(p, sill, W - p, head), [], -0.19); continue; }
    sheet(g, f, rect(p, 0, W - p, sill)); slab(g, f, 0.09, 0, p, head, 0, 0.2, 'b'); slab(g, f, W - p, 0, W - 0.09, head, 0, 0.2, 'b'); sheet(g, f, rect(0, 0, 0.09, head)); sheet(g, f, rect(W - 0.09, 0, W, head)); jambs(g, f, p, sill, W - p, head, -0.16, false);
    g.use(STONE); slab(g, f, p, sill - 0.14, W - p, sill, -0.16, 0.08, 'lr'); g.use(BLACK); g.cylinder(f.p(0, 0.1, 0.09), f.p(0, head, 0.09), 0.06, 0.06, 5, false); panes(g, f, p, sill, W - p, head, glass, 3, 4, 6, 0.67, true);
  }
}

interface Hole { u0: number; v0: number; u1: number; v1: number; cols: number; n: number; m: number }
const LOW = 1.5, HEAD = 5.55;
/** One of the two brick walls that close the ring. `cut` = outline over the pavement. */
function endWall(g: Geo, f: Face, cut: V2[], holes: Hole[], gaps: V2[][], hi: boolean): void {
  g.use(BRICK); sheet(g, f, cut, [...holes.map((h) => rect(h.u0, h.v0, h.u1, h.v1)), ...gaps]); for (const l of gaps) jambs(g, f, l[0]![0], 0, l[1]![0], l[2]![1], -0.36); for (const h of holes) { g.use(BRICK); jambs(g, f, h.u0, h.v0, h.u1, h.v1, -0.2); panes(g, f.sub(0, f.len, 0, -0.04), h.u0, h.v0, h.u1, h.v1, GL.dim, h.cols, h.n, h.m, h.m > 5 ? 0.62 : 0, hi); g.use(STONE); slab(g, f, h.u0 - 0.42, h.v1, h.u1 + 0.42, h.v1 + 0.5, 0, 0.05); slab(g, f, h.u0 - 0.12, h.v0 - 0.13, h.u1 + 0.12, h.v0, -0.2, 0.09); }
  // back of the parapet, coping
  const b = f.back(-0.42), W = f.len; g.use(BRICK); sheet(g, b, cut.map(([u, v]): V2 => [W - u, Math.max(v, 5.4)]).reverse()); g.use(COPE); for (let i = 0; i < cut.length; i++) { const [a, v] = cut[i]!, [c, w] = cut[(i + 1) % cut.length]!; if (v < 1 && w < 1) continue; if (v < 1 || w < 1) { g.use(BRICK); const h = Math.max(v, w); if (v < 1) g.quad(f.p(a, 0, 0), f.p(a, 0, -0.42), f.p(a, h, -0.42), f.p(a, h, 0)); else g.quad(f.p(a, 0, -0.42), f.p(a, 0, 0), f.p(a, h, 0), f.p(a, h, -0.42)); g.use(COPE); continue; } if (Math.abs(v - w) < 0.01) { const x0 = Math.min(a, c), x1 = Math.max(a, c); slab(g, f, x0 - 0.05, v, x1 + 0.05, v + 0.12, -0.48, 0.07); g.quad(f.p(x1 + 0.05, v, -0.48), f.p(x0 - 0.05, v, -0.48), f.p(x0 - 0.05, v + 0.12, -0.48), f.p(x1 + 0.05, v + 0.12, -0.48)); } else { g.use(BRICK); const lo = Math.min(v, w), h = Math.max(v, w); const p = f.p(a, lo, 0), q = f.p(a, lo, -0.42), r = f.p(a, h, -0.42), t = f.p(a, h, 0); g.quad(p, q, r, t); g.quad(q, p, t, r); g.use(COPE); } }
}

function ends(g: Geo, hi: boolean): void {
  // east wall, towards the water tower: the brewery
  const a = xz(73.95, A0), b = xz(R0 - 0.1, A0), f = Face.from(a[0], a[1], b[0], b[1], Y), W = f.len, big = (u0: number, u1: number, cols: number): Hole => ({ u0, v0: LOW, u1, v1: HEAD, cols, n: 4, m: 8 }), upper = (u0: number, u1: number): Hole => ({ u0, v0: 7.75, u1, v1: 9.65, cols: 3, n: 3, m: 4 });
  endWall(g, f, [[0, 0], [W, 0], [W, 7.35], [25.8, 7.35], [25.8, 11.05], [18.9, 11.05], [18.9, 10.8], [12.1, 10.8], [12.1, 7.25], [6.3, 7.25], [6.3, 6.95], [0, 6.95]], [big(7.5, 11.8, 3), big(13.7, 17.9, 3), big(19.9, 23.9, 3), big(26.1, 29.8, 3), big(31.7, 34.4, 2), upper(13.7, 17.9), upper(19.9, 23.9)], [rect(1.3, 0, 3.5, 2.6), rect(5.7, 0, 6.72, 2.35)], hi);
  g.use(BLACK); sheet(g, f, rect(1.3, 0, 3.5, 2.6), [], -0.14); sheet(g, f, rect(5.7, 0, 6.72, 2.35), [], -0.14); g.use(STONE); slab(g, f, 0.7, 2.6, 4.2, 3.05, 0, 0.05);
  if (hi) {
    g.use(BOARD); for (const u of [1.34, 2.42]) slab(g, f, u, 0.03, u + 1.04, 2.56, -0.14, -0.09); g.use(M.steel); slab(g, f, 2.33, 0.95, 2.36, 1.3, -0.09, -0.04); slab(g, f, 2.45, 0.95, 2.48, 1.3, -0.09, -0.04); slab(g, f, 6.56, 1, 6.6, 1.2, -0.14, -0.08); panes(g, f.sub(0, W, 0, 0.04), 5.86, 1.15, 6.56, 2.15, GL.lobby, 1, 3, 3, 0, true);
    letters(g, f, 'caslon', 'STEAM WHISTLE BREWING', 19.6, 6.22, 0.86, { center: true, d: 0.05, depth: 0.08, track: 0.03, face: CREAM, side: COPE, tol: 0.018 });
    // round sign over the door: ring, whistle drawn from plain shapes
    g.use(WHITE); sheet(g, f, circle(2.5, 4.25, 0.78, 28), [], 0.06); g.use(BLUE); sheet(g, f, circle(2.5, 4.25, 0.7, 28), [circle(2.5, 4.25, 0.64, 28)], 0.066); slab(g, f, 2.42, 3.95, 2.58, 4.55, 0.06, 0.07); sheet(g, f, arch(2.36, 4.5, 2.64, 4.62, 0.12, 5), [], 0.074); slab(g, f, 1.98, 4.1, 3.02, 4.3, 0.06, 0.078); letters(g, f, 'sans', 'STEAM WHISTLE', 2.5, 4.15, 0.1, { center: true, d: 0.082, face: WHITE, tol: 0.05 });
    g.use(BLACK); for (const u of [12.7, 13.4, 14.1, 18.4, 18.95, 19.5, 24.3, 24.9, 25.5, 2.5, 6.2]) { const v = u < 3 ? 5.5 : u < 7 ? 3 : 7.62, e = u < 7 ? 0.45 : 0.5; g.tube([f.p(u, v, 0.02), f.p(u, v + 0.22, 0.12), f.p(u, v + 0.24, e - 0.08), f.p(u, v + 0.08, e)], 0.016, 3, false); const c = f.p(u, v, e); g.lathe(c[0], c[2], [[0.17, c[1] - 0.02], [0.03, c[1] + 0.12]], 7); }
    // low bench rail with planter tubs along the wall
    guard(g, [f.p(7.2, 0, 3.5), f.p(37, 0, 3.5)], 2.4);
  }
  // north-west wall, behind the coal tower: the games hall
  const c = xz(R0 - 0.1, A1), d = xz(77.15, A1), q = Face.from(c[0], c[1], d[0], d[1], Y), V = q.len; endWall(g, q, [[0, 0], [V, 0], [V, 6.75], [31, 6.95], [31, 7.25], [25.5, 7.25], [25.5, 11.05], [18.8, 11.05], [18.8, 10.8], [12.1, 10.8], [12.1, 7.35], [0, 7.35]], [big(2, 5.3, 2), big(7, 11.2, 3), big(13.7, 17.9, 3), big(19.9, 23.9, 3), upper(13.7, 17.9), upper(19.9, 23.9)], [rect(27.4, 0, 36, 3.3)], hi);
  { const e = q.sub(27.4, 36, 0, -0.3); if (hi) { panes(g, e.sub(0, e.len, 0, 0.1), 0, 0, 2.6, 3.3, GL.lobby, 2, 1, 2, 0, true); panes(g, e.sub(0, e.len, 0, 0.1), 6, 0, 8.6, 3.3, GL.lobby, 2, 1, 2, 0, true); pair(g, e, 2.6, 4.3, 3.3, 0.8); pair(g, e, 4.3, 6, 3.3, 0.8); g.use(BLACK); slab(g, q, 27.1, 3.42, 36.3, 3.62, 0, 1.7); for (const u of [27.6, 31.7, 35.8]) beam(g, q.p(u, 3.6, 1.6), q.p(u, 4.7, 0.02), 0.035, 0.035); letters(g, q, 'geo', 'THE REC ROOM', 33.3, 4.85, 0.95, { center: true, d: 0.06, depth: 0.12, track: 0.05, face: L.letterWhite, side: BLACK, tol: 0.012 }); letters(g, q, 'sans', 'EATS & ENTERTAINMENT', 33.3, 4.3, 0.28, { center: true, d: 0.05, track: 0.04, face: L.letterWhite, tol: 0.03 }); } else { g.use(GL.lobby); sheet(g, e, rect(0, 0, 8.6, 3.3)); } }
}

/** Later wing on the west side: brick with windows under concrete lintels, a low porch at its north corner. */
const WING = [-646.7, 507.7, -672, 513.2, -665.1, 545.8, -647.2, 564, -631.3, 560.2], PORCH = [-653.1, 509.1, -658.2, 505, -665.5, 506.4, -664, 511.45];
function wing(g: Geo, hi: boolean): void {
  const r = shift(WING, -OX, -OZ), H = 6.35, F = Face.ring(r, Y); F.forEach((f, i) => { if (i === 4) return; const n = Math.max(1, Math.round((f.len - 2) / 5.4)), w = f.len / n, hs = Array.from({ length: n }, (_, k) => rect((k + 0.5) * w - 1.55, 1.5, (k + 0.5) * w + 1.55, 4.6)).filter(([a]) => !(i === 0 && a![0] > 5 && a![0] < 19)); g.use(BRICK); sheet(g, f, rect(0, 0, f.len, H), hs); for (const h of hs) { const [a, , b] = [h[0]!, h[1]!, h[2]!]; panes(g, f, a[0], a[1], b[0], b[1], GL.dim, 2, 3, 6, 0.62, hi); g.use(STONE); slab(g, f, a[0] - 0.35, b[1], b[0] + 0.35, b[1] + 0.42, 0, 0.05); slab(g, f, a[0] - 0.1, a[1] - 0.12, b[0] + 0.1, a[1], -0.16, 0.08); g.use(BRICK); jambs(g, f, a[0], a[1], b[0], b[1], -0.16); } });
  g.use(COPE); sweep(g, r, false, [[0, H - 0.02], [0.07, H - 0.02], [0.07, H + 0.12], [-0.38, H + 0.12], [-0.38, H - 0.4]], Y);
  // its roof runs up to the eaves of the ring
  const back = STALLS.filter((s) => s.n >= 22 && s.n <= 28).map((s) => xz(s.n === 22 ? 73.4 : 76.7, s.n === 22 ? s.a0 + 3 : s.a0)); back.push(xz(76.7, 188.2)); g.use(ROOF); g.cap(ccw([...r, ...back.flat()]), Y + H - 0.32);
  const p = shift(PORCH, -OX, -OZ), h = 3.3; Face.ring(p, Y).forEach((f, i) => { if (i === 3) return; g.use(BRICK); const door = i === 0, win = i === 2 ? null : rect(f.len / 2 - 0.8, door ? 0 : 1.1, f.len / 2 + 0.8, 2.5); sheet(g, f, rect(0, 0, f.len, h), win ? [win] : []); if (win) { jambs(g, f, win[0]![0], win[0]![1], win[2]![0], win[2]![1], -0.16); if (door) pair(g, f.sub(f.len / 2 - 0.8, f.len / 2 + 0.8, 0, -0.1), 0, 1.6, 2.5, 0, hi); else panes(g, f, win[0]![0], win[0]![1], win[2]![0], win[2]![1], GL.dim, 2, 2, 3, 0, hi); g.use(STONE); slab(g, f, win[0]![0] - 0.3, 2.5, win[2]![0] + 0.3, 2.85, 0, 0.05); } }); g.use(BLACK); sweep(g, p.slice(0, 8), false, [[0, h - 0.05], [0.4, h - 0.05], [0.4, h + 0.12], [-0.1, h + 0.16]], Y); g.use(ROOF); g.cap(p, Y + h + 0.13);
}

// ---- turntable
const { r: RP, half: HB, turn: PHI } = TURNTABLE, FLOOR = -1.42, WALLR = 18.9;
/** Everything in the frame of the bridge: x along it, z across. */
const ALONG: M4 = [Math.cos(PHI * D), 0, Math.sin(PHI * D), 0, 0, 1, 0, 0, -Math.sin(PHI * D), 0, Math.cos(PHI * D), 0, 0, 0, 0, 1];
function pit(g: Geo, hi: boolean): void {
  const n = hi ? 72 : 24, da = 360 / n, R = hi ? WALLR : WALLR / Math.cos(Math.PI / n) + 0.02; for (let i = 0; i < n; i++) { const a = i * da, b = a + da; g.use(PIT); const f = face(R, a, b).sub(0, face(R, a, b).len, FLOOR - Y); // the coarse wall must not stand in front of the fine one, or it takes its light
     sheet(g, f, rect(0, 0, f.len, 0.06 - FLOOR), [], 0, [i * f.len, 0]); g.use(GRAVEL); g.face3(at(0, 0, FLOOR), at(WALLR, b, FLOOR), at(WALLR, a, FLOOR));
    // planks around the edge, their nosing over the wall
    g.use(PLANK); const p = at(WALLR - 0.16, a, Y + 0.012), q = at(WALLR - 0.16, b, Y + 0.012), r = at(RP + 0.06, b, Y + 0.012), s = at(RP + 0.06, a, Y + 0.012), L0 = f.len, u = i * L0; g.quad(p, q, r, s, [[u, 0], [u + L0, 0], [u + L0, 1.5], [u, 1.5]]); if (hi) { const e = face(WALLR - 0.16, a, b); g.quad(e.p(0, -0.2), e.p(e.len, -0.2), e.p(e.len, 0.012), e.p(0, 0.012)); } }
  if (!hi) return;
  // ring rail on short sleepers, moss where nobody walks
  const pick = rng(17); for (let i = 0; i < 72; i++) { const a = i * 5, c = at(17.75, a, FLOOR), f = new Face([c[0], FLOOR, c[2]], -Math.sin(a * D), Math.cos(a * D), 1); g.use(PLANK); slab(g, f, -0.13, 0, 0.13, 0.13, -0.72, 0.72, 'b'); if (pick() < 0.4) { const b = a + 0.6 + pick() * 1.8; g.use(MOSS); sector(g, 16.2 + pick() * 0.6, FLOOR + 0.008, 16.95, FLOOR + 0.008, b, b + 0.9 + pick() * 1.6); } }
  g.use(RAILS); g.lathe(0, 0, [[17.71, FLOOR + 0.13], [17.71, FLOOR + 0.27], [17.71, FLOOR + 0.27], [17.79, FLOOR + 0.27], [17.79, FLOOR + 0.27], [17.79, FLOOR + 0.13]].reverse() as V2[], 54);
}
function bridge(g: Geo, hi: boolean): void {
  const b = new Geo(), R = WALLR - 0.06, w = HB + 0.12, y = Y + 0.014; b.use(PLANK); b.quad([-RP, y, w], [RP, y, w], [RP, y, -w], [-RP, y, -w], [[w, 0], [w, RP * 2], [-w, RP * 2], [-w, 0]]); b.use(CEDAR); for (const e of [1, -1]) { const p: V3[] = [[-R, y - 0.16, e * w], [R, y - 0.16, e * w], [R, y, e * w], [-R, y, e * w]]; if (e > 0) b.quad(p[0]!, p[1]!, p[2]!, p[3]!); else b.quad(p[1]!, p[0]!, p[3]!, p[2]!); }
  b.use(BLACK); for (const e of [1, -1]) { b.box(0, -0.62, e * 1.2, R * 2, 0.86, 0.12, 'yY'); b.box(0, -1.03, e * 1.2, R * 2, 0.05, 0.42); b.box(0, -0.2, e * 1.2, R * 2, 0.05, 0.42, 'Y'); } b.use(PIT); b.cylinder([0, FLOOR, 0], [0, -1.05, 0], 1.7, 1.55, hi ? 20 : 8, false);
  if (hi) {
    b.use(BLACK); for (let i = 0; i <= 28; i++) for (const e of [1, -1]) { const x = lerp(-R + 0.4, R - 0.4, i / 28); b.box(x, -0.62, e * 1.36, 0.05, 0.82, 0.2, e > 0 ? 'zyY' : 'ZyY'); } b.use(PLANK); for (let i = 0; i < 30; i++) for (const e of [1, -1]) { const x = lerp(-R + 0.35, R - 0.35, i / 29); b.box(x, -0.12, e * 1.72, 0.24, 0.22, 1.08, e > 0 ? 'zY' : 'ZY'); }
    b.use(RAILS); for (const e of [1, -1]) { b.quad([-RP, y + 0.012, e * 0.7175 + 0.035], [RP, y + 0.012, e * 0.7175 + 0.035], [RP, y + 0.012, e * 0.7175 - 0.035], [-RP, y + 0.012, e * 0.7175 - 0.035]); }
    // carriages at both ends that run on the ring rail
    for (const e of [1, -1]) { b.use(BLACK); b.box(e * 17.75, -0.86, 0, 0.5, 0.34, 3.7); b.use(RAILS); for (const k of [1, -1]) b.cylinder([e * 17.62, FLOOR + 0.6, k * 1.62], [e * 17.88, FLOOR + 0.6, k * 1.62], 0.33, 0.33, 14); }
    for (const e of [1, -1]) guard(b, [[-RP + 0.1, Y, e * (HB - 0.02)], [RP - 0.1, Y, e * (HB - 0.02)]], 2.55); b.use(YELLOW); for (const [x, z] of [[-1, 1], [1, -1]] as const) for (const v of [0.5, 0.98]) b.box(x * (RP - 0.7), Y + v, z * (HB - 0.13), 1.1, 0.06, 0.05);
  }
  g.append(b, ALONG);
}
/** Black railing: round top rail, two flat bars, posts. */
function guard(g: Geo, p: V3[], every: number): void {
  g.use(BLACK); for (let i = 0; i + 1 < p.length; i++) { const a = p[i]!, b = p[i + 1]!, L0 = v3.len(v3.sub(b, a)), n = Math.max(1, Math.round(L0 / every)), up = (q: V3, y: number): V3 => [q[0], q[1] + y, q[2]]; beam(g, up(a, 1.08), up(b, 1.08), 0.055, 0.055, [0, 1, 0], false); for (const v of [0.2, 0.62]) g.quad2(up(a, v), up(b, v), up(b, v + 0.05), up(a, v + 0.05)); for (let k = i ? 1 : 0; k <= n; k++) { const c = v3.lerp(a, b, k / n); g.box(c[0], c[1] + 0.54, c[2], 0.05, 1.08, 0.05, 'yY'); } }
}
/** The two halves of the pit left and right of the bridge, `d` larger. */
const halves = (d: number, n: number): number[][] => { const e = Math.asin(HB / RP) / D; return [0, 180].map((o) => ccw(Array.from({ length: n + 1 }, (_, i) => xz(RP + d, PHI + o + e + ((180 - 2 * e) * i) / n)).flat())); };

/** Fenced places with tables, as [inner radius, outer radius, from, to in degrees]: the brewery's garden and the terrace of the games hall. */
const GARDEN = [23.7, 35.6, 29, 50] as const, TERRACE = [23.4, 35.6, 152, 211] as const;
const wedge = ([r0, r1, a, b]: readonly [number, number, number, number], n: number): number[] => ccw([...Array.from({ length: n + 1 }, (_, i) => xz(r0, lerp(a, b, i / n))), ...Array.from({ length: n + 1 }, (_, i) => xz(r1, lerp(b, a, i / n)))].flat());
function yard(g: Geo, hi: boolean, lights: PropLight[] | null): void {
  // brick paving between turntable and doors, and in front towards the park
  const n = hi ? 64 : 16, span = A1 - A0; g.use(PAVE); for (let i = 0; i < n; i++) sector(g, RP, Y + 0.006, R0 + 0.3, Y + 0.006, A0 + (span * i) / n, A0 + (span * (i + 1)) / n); const m = hi ? 26 : 8, reach = (a: number) => (a < 250 ? 27.5 : a < 312 ? 25 : 23.2); for (let i = 0; i < m; i++) { const a = A1 + ((361 - A1) * i) / m, b = A1 + ((361 - A1) * (i + 1)) / m; sector(g, RP, Y + 0.006, reach((a + b) / 2), Y + 0.006, a, b); }
  if (!hi) return;
  // a track to every stall, flush with the bricks
  for (const s of STALLS) { const a = (s.a0 + s.a1) / 2, c = xz(1, a), t = [-c[1], c[0]] as const; for (const e of [-0.7175, 0.7175]) for (const [o, w, y, mat] of [[0, 0.07, 0.014, RAILS], [e > 0 ? -0.075 : 0.075, 0.075, 0.011, GROOVE]] as const) { const P = (r: number, k: number): V3 => [c[0] * r + t[0] * (e + o + k), Y + y, c[1] * r + t[1] * (e + o + k)]; g.use(mat); g.quad(P(RP + 0.04, -w / 2), P(RP + 0.04, w / 2), P(R0 + 0.1, w / 2), P(R0 + 0.1, -w / 2)); } }
  for (const h of halves(-0.12, 25)) { const p: V3[] = []; for (let i = 0; i < h.length; i += 2) p.push([h[i]!, Y, h[i + 1]!]); guard(g, p, 2.6); }
  // tubs of flowers; the plants come from planting.ts
  for (const [x, z] of TUBS) { const c = [x - OX, z - OZ] as const, q = (k: number, y: number): V3[] => [[c[0] - k, y, c[1] + k], [c[0] + k, y, c[1] + k], [c[0] + k, y, c[1] - k], [c[0] - k, y, c[1] - k]], lo = q(0.27, Y), up = q(0.4, Y + 0.8); g.use(BLACK); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(lo[i]!, lo[j]!, up[j]!, up[i]!); } g.use(M.soil); const e = q(0.39, TUB_H); g.quad(e[0]!, e[1]!, e[2]!, e[3]!); }
  // black fence around the garden, strings of bulbs over it
  const fence = (l: V3[]) => { g.use(BLACK); for (let i = 0; i + 1 < l.length; i++) { const a = l[i]!, b = l[i + 1]!, L0 = v3.len(v3.sub(b, a)), k = Math.max(1, Math.round(L0 / 0.24)), up = (q: V3, y: number): V3 => [q[0], q[1] + y, q[2]]; for (const v of [0.12, 0.98]) g.quad2(up(a, v), up(b, v), up(b, v + 0.045), up(a, v + 0.045)); for (let j = 0; j <= k; j++) { const c = v3.lerp(a, b, j / k), post = j === 0 || j === k; if (post) g.box(c[0], c[1] + 0.54, c[2], 0.05, 1.08, 0.05, 'yY'); else { const w = v3.scale(v3.norm(v3.sub(b, a)), 0.011), up2 = (q: V3, y: number): V3 => [q[0], q[1] + y, q[2]]; g.quad2(up2(v3.sub(c, w), 0.14), up2(v3.add(c, w), 0.14), up2(v3.add(c, w), 1), up2(v3.sub(c, w), 1)); } } } }, arc = (r: number, a: number, b: number, k: number): V3[] => Array.from({ length: k + 1 }, (_, i) => at(r, lerp(a, b, i / k), Y));
  fence(arc(GARDEN[0], GARDEN[2], 38, 2)); fence(arc(GARDEN[0], 42, GARDEN[3], 2)); for (const a of [GARDEN[2], GARDEN[3]]) fence([at(GARDEN[0], a, Y), at(35.8, a, Y)]); fence(arc(TERRACE[0], TERRACE[2], 178, 5)); fence(arc(TERRACE[0], 183, TERRACE[3], 5)); fence([at(TERRACE[0], TERRACE[3], Y), at(35.8, TERRACE[3], Y)]);
  const mast = [[24, 29.3], [34.8, 29.2], [24, 39], [35, 39.5], [24, 49.7], [35, 49.8], [23.8, 155], [35, 155], [23.8, 182], [35, 182], [23.8, 208], [35, 208]].map(([r, a]) => at(r!, a!, Y)); g.use(BLACK); for (const p of mast) g.cylinder(p, [p[0], Y + 4.1, p[2]], 0.045, 0.035, 6, false); for (const [a, b] of [[0, 3], [2, 1], [2, 5], [4, 3], [6, 9], [8, 7], [8, 11], [10, 9]] as const) { const p = mast[a]!, q = mast[b]!, k = 9, pt = (t: number): V3 => { const c = v3.lerp(p, q, t); return [c[0], Y + 4.05 - Math.sin(t * Math.PI) * 0.75, c[2]]; }; g.use(BLACK); g.tube(Array.from({ length: k + 1 }, (_, i) => pt(i / k)), 0.008, 3, false); g.use(BULB); for (let i = 1; i < k * 2; i += 2) { const c = pt(i / (k * 2)); g.ellipsoid([c[0], c[1] - 0.06, c[2]], [0.05, 0.065, 0.05], 4, 2); } }
  if (lights) { for (const [r, a] of [[29, 34], [29, 45], [29, 168], [29, 195]] as const) lights.push({ pos: at(r, a, Y + 3.3), color: [1, 0.76, 0.46], intensity: 7, range: 12 }); for (const a of [10, 66, 111.5, 138, 178]) lights.push({ pos: at(R0 - 1.1, a, Y + 5.2), color: [1, 0.8, 0.55], intensity: 10, range: 12, dir: [0, -1, 0], cone: 1.25 }); for (const u of [44, 56, 68]) lights.push({ pos: [u, Y + 7.3, -0.6], color: [1, 0.84, 0.62], intensity: 9, range: 9, dir: [0, -1, 0.35], cone: 1.2 }); const e = at(68, A1 + 2, Y + 3.2); lights.push({ pos: e, color: [1, 0.85, 0.65], intensity: 9, range: 10, dir: [0, -1, 0], cone: 1.3 }); }
  g.use(BLACK); for (const a of [10, 66, 111.5, 138, 178]) { const q = face(R0, a - 1, a + 1), u = q.len / 2; g.tube([q.p(u, 5.05, 0.02), q.p(u, 5.42, 0.3), q.p(u, 5.4, 0.9), q.p(u, 5.28, 1.02)], 0.018, 4, false); const c = q.p(u, 5.16, 1.02); g.lathe(c[0], c[2], [[0.2, c[1]], [0.06, c[1] + 0.13], [0.01, c[1] + 0.15]], 8); g.use(BULB); g.ellipsoid([c[0], c[1] + 0.03, c[2]], [0.05, 0.05, 0.05], 6, 4); g.use(BLACK); }
}

function build(hi: boolean, lights: PropLight[] | null = null): Geo {
  const g = new Geo(); yardSide(g, hi); monitor(g, hi); roofs(g, hi); outside(g, hi); ends(g, hi); wing(g, hi); pit(g, hi); bridge(g, hi); yard(g, hi, lights); return clean(g);
}

const W = (r: number[]) => shift(r, OX, OZ);
/** Building as one outline: the yard side stands a little forward where door leaves are open. */
function outline(): number[] {
  const inner: V2[] = STALLS.flatMap((s) => { const r = LOOK[s.n - 1] === 'open' ? 34.55 : 36.2; return [xz(r, s.a0 + 0.02), xz(r, s.a1 - 0.02)]; }), outer: V2[] = STALLS.flatMap((s) => [xz(s.R + 0.3, s.a0 + 0.01), xz(s.R + 0.3, s.a1 - 0.01)]).reverse(); return ccw([...inner, ...outer].flat());
}
const box = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x0, z1, x1, z1, x1, z0];

export const roundhouse: LandmarkDef = {
  id: 'roundhouse', name: 'John Street Roundhouse',
  blurb: 'Built between 1929 and 1931 for the locomotives of the Canadian Pacific, with 32 stalls around a turntable. Today beer is brewed in the east, people play games in the west, and the Toronto Railway Museum lives in between.',
  x: OX, z: OZ, yaw: 0, clear: [box(-594, 537.5, -588, 543)], pits: halves(-0.04, 40).map(W), bare: [ringCircle(OX, OZ, 37, 40)],
  view: lookFrom(-549, 486, -580, 540),
  build() {
    const lights: PropLight[] = [];
    return { geo: build(true, lights), far: build(false), lights, solid: [W(outline()), ...halves(0, 30).map(W), ccw(WING), ccw(PORCH), W(wedge(GARDEN, 4)), W(wedge(TERRACE, 10)), box(OX + 38.6, OZ - 2.75, OX + 63.4, OZ + 0.2)] };
  },
};
