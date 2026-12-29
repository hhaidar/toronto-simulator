/**
 * College Street United Church at Bathurst Street. Of the Presbyterian church of 1885 the red corner tower was kept, with its gables and the thin copper spire on its corner; behind it stand the flats of
 * about 1990, eight storeys of orange brick and brown glass under a dark metal mansard, which draw back from the tower in a hollow curve. The congregation meets on the ground floor between the tower and
 * the little gabled pavilion on Bathurst Street. Plan after OpenStreetMap, heights after the City's survey and photographs (docs/credits/north-west.md). The model stands square; `yaw` turns it.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { GREY, op, steep, stonewall, type Op } from './campus-mullions.ts';
import { CH, coping, corbels, gabled, hoop, lancet, oct, plinth, type Dress } from './church-kit.ts';
import { Face, clean, lerp, lookFrom, rect, reveal, ringOffset, ringRect, sheet, slab, worldRing } from './kit.ts';
import { GL, L, litGlass } from './mats.ts';
import type { LandmarkDef } from './types.ts';

/** Origin: middle of the tower. */
const OX = -1784.85, OZ = -1648.85, YAW = -0.0156, W = worldRing(OX, OZ, YAW), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax, az, bx, bz);
const BRICK = defineMaterial('lm.collegeunited.brick', { color: [0.52, 0.315, 0.225], rough: 0.9, tex: 'brick_red' }), BAND = CH.stone, FRAME = L.frameDark, METAL = defineMaterial('lm.collegeunited.metal', { color: [0.13, 0.12, 0.115], rough: 0.5, metal: 0.3 });
const T: Dress = { ...GREY, wall: CH.red, trim: CH.sand, roof: CH.slate, metal: CH.copper, frame: M.paintWhite }, N: Dress = { ...T, wall: BRICK, trim: BRICK, roof: METAL, metal: METAL, frame: FRAME };
/** Floors of the flats: top of the shops, then every storey, foot and top of the mansard; roof of the low curved part. */
const SHOP = 4.6, H = 2.85, FLOORS = [0, 1, 2, 3, 4].map((i) => SHOP + i * H), TOP = SHOP + 6 * H, ROOF = 24.55, LOW = 8.3, BACK = 1;
/** Hollow curve: its middle, and its radius below and above. */
const CX = 8, CZ = -2.5, R0 = 6.82, R1 = 9;
const curve = (r: number, m: number): V2 => { const t = m / r; return [CX - Math.cos(t) * r, CZ - Math.sin(t) * r]; };

/** Glass of one bay behind the wall: a sheet for every storey, dark panels between them, posts. */
function glazing(g: Geo, f: Face, u0: number, u1: number, rows: readonly (readonly [number, number])[], rnd: () => number, n: number, hi: boolean, D = -0.22): void {
  if (!hi) { for (const [a, b] of rows) { g.use(litGlass(rnd())); sheet(g, f, rect(u0, a, u1, b), [], 0.05); } return; }
  const w = (u1 - u0) / n; rows.forEach(([a, b], i) => { for (let j = 0; j < n; j++) { if (j && rnd() < 0.6) { sheet(g, f, rect(u0 + j * w, a, u0 + (j + 1) * w, b), [], D); continue; } g.use(litGlass(rnd())); sheet(g, f, rect(u0 + j * w, a, u0 + (j + 1) * w, b), [], D); } g.use(FRAME); const next = rows[i + 1]; if (next) sheet(g, f, rect(u0, b, u1, next[0]), [], D + 0.05); slab(g, f, u0, a, u1, a + 0.07, D, D + 0.07, 'lr'); slab(g, f, u0, a + 0.95, u1, a + 1, D, D + 0.05, 'lr'); slab(g, f, u0, b - 0.06, u1, b, D, D + 0.07, 'lr'); });
  g.use(FRAME); for (let j = 0; j <= n; j++) { const u = Math.min(u1 - 0.07, Math.max(u0, u0 + j * w - 0.035)); slab(g, f, u, rows[0]![0], u + 0.07, rows[rows.length - 1]![1], D, D + 0.08, 'tb'); }
}
/** Street front of the flats: shops, brick piers with four storeys of glass between them, a pale course, one more storey. `top` = where the brick ends. */
function front(g: Geo, hi: boolean, f: Face, bays: readonly (readonly [number, number])[], top: number, shops: boolean, n = 3): void {
  const rnd = rng(Math.round(f.len * 91 + top * 7)), tall = FLOORS.map((v): [number, number] => [v + 0.3, v + H - 0.3]), high: [number, number] = [TOP - H + 0.35, TOP - 0.5], six = top > TOP - 0.5, holes: V2[][] = []; for (const [a, b] of bays) { holes.push(rect(a, tall[0]![0], b, tall[4]![1])); if (six) holes.push(rect(a, high[0], b, high[1])); if (shops) holes.push(rect(a, 0.5, b, 3.8)); }
  g.use(BRICK); sheet(g, f, rect(0, 0, f.len, top), hi ? holes : []); if (hi) for (const q of holes) reveal(g, f, q, 0, -0.22); for (const [a, b] of bays) { glazing(g, f, a, b, tall, rnd, n, hi); if (six) glazing(g, f, a, b, [high], rnd, n, hi); if (shops) { g.use(GL.lobby); sheet(g, f, rect(a, 0.5, b, 3.8), [], hi ? -0.22 : 0.05); if (hi) { g.use(FRAME); for (let j = 0; j <= n; j++) { const u = Math.min(b - 0.07, a + (j * (b - a)) / n); slab(g, f, u, 0.5, u + 0.07, 3.8, -0.22, -0.13, 'tb'); } slab(g, f, a, 2.9, b, 2.97, -0.22, -0.14, 'lr'); } } }
  g.use(BAND); slab(g, f, 0, 3.98, f.len, SHOP, 0, 0.06, hi ? 'lr' : 'lrtb'); if (six) { slab(g, f, 0, TOP - H - 0.16, f.len, TOP - H + 0.2, 0, 0.05, hi ? 'lr' : 'lrtb'); } g.use(BRICK); if (hi) slab(g, f, 0, top - 0.16, f.len, top, 0, 0.06, 'lr');
}
/** Even bays between piers along a front. */
const even = (len: number, n: number, pier: number, edge = pier): [number, number][] => { const w = (len - edge * 2 - pier * (n - 1)) / n; return Array.from({ length: n }, (_, i) => [edge + i * (w + pier), edge + i * (w + pier) + w]); };

/** Metal slope of the top storey over one front, with deep windows cut into it: `wins` = [from, to]; a and b = the inner corners at the top. */
function mansard(g: Geo, hi: boolean, f: Face, a: V3, b: V3, wins: readonly (readonly [number, number])[], ribs: boolean): void {
  const y0 = TOP, y1 = ROOF, vh = 24, S = (u: number, v: number): V3 => { const t = (v - y0) / (y1 - y0), q: V3 = u <= 0 ? a : u >= f.len ? b : f.p(u, y1, -BACK), p = f.p(Math.min(f.len, Math.max(0, u)), y0, 0); return [lerp(p[0], q[0], t), v, lerp(p[2], q[2], t)]; }, piece = (u0: number, u1: number, v0 = y0): void => { if (u1 - u0 < 1e-3) return; g.use(METAL); g.quad(S(u0, v0), S(u1, v0), S(u1, y1), S(u0, y1)); };
  let u = 0; for (const [p, q] of wins) { piece(u, p); piece(p, q, vh); u = q; const D = -BACK - 0.12; if (!hi) { g.use(GL.dim); g.quad(S(p, y0), S(q, y0), S(q, vh), S(p, vh)); continue; } g.use(GL.warm); sheet(g, f, rect(p, y0, q, vh), [], D); g.use(FRAME); g.quad(S(q, vh), S(p, vh), f.p(p, vh, D), f.p(q, vh, D)); g.quad(f.p(p, y0, 0), f.p(p, y0, D), f.p(p, vh, D), S(p, vh)); g.quad(f.p(q, y0, D), f.p(q, y0, 0), S(q, vh), f.p(q, vh, D)); g.quad(f.p(p, y0 + 0.02, 0), f.p(q, y0 + 0.02, 0), f.p(q, y0 + 0.02, D), f.p(p, y0 + 0.02, D)); for (const m of [1 / 3, 2 / 3]) { const e = lerp(p, q, m); slab(g, f, e - 0.035, y0, e + 0.035, vh, D, D + 0.07, 'tb'); } g.use(GL.rail); sheet(g, f, rect(p, y0 + 0.08, q, y0 + 0.95), [], -0.04); g.use(FRAME); slab(g, f, p, y0 + 0.95, q, y0 + 1, -0.07, -0.02, 'lr'); }
  piece(u, f.len); if (!hi || !ribs) return; const n = Math.max(1, Math.round(f.len / 0.55)), along = (q: V3): number => (q[0] - f.o[0]) * f.ux + (q[2] - f.o[2]) * f.uz, ua = along(a), ub = along(b); for (let i = 0; i <= n; i++) { const c = (i * f.len) / n; if (wins.some(([p, q]) => c > p - 0.05 && c < q + 0.05)) continue; const e = Math.min(f.len - 0.03, Math.max(0.03, c)), k = 0.03, yt = lerp(y0, y1, Math.min(1, ua > 0 ? e / ua : 1, ub < f.len ? (f.len - e) / (f.len - ub) : 1)), P = (x: number, o: V3): V3 => [o[0] + f.nx * 0.04 + f.ux * x, o[1], o[2] + f.nz * 0.04 + f.uz * x]; g.use(L.stoneDark); g.quad(P(-k, S(e, y0)), P(k, S(e, y0)), P(k, S(e, yt)), P(-k, S(e, yt))); }
}

function flats(g: Geo, hi: boolean): void {
  // hollow curve cut into pieces: a post where the glass ends, three or one panes between posts
  const cuts: [number, boolean][] = hi ? [[1, false], [2.4, true], [2.8, false], [3.95, true], [5.1, true], [6.25, true], [6.75, false], [7.9, true], [9.05, true], [10.2, true], [10.7, false], [11.85, true], [13, true], [14.1372, true]] : [[2.8, false], [6.5, true], [10.45, true], [14.1372, true]];
  const arc = [curve(R1, 0), ...cuts.map(([m]) => curve(R1, m))], n = arc.length - 1, ring = [-28.52, -17.61, -28.52, 4.92, -4.54, 4.92, -4.54, 1.6, -1, 1.6, ...arc.flat(), 12.16, -11.5, 12.16, -31.2, -11.57, -31.2, -11.57, -22.7, -18.69, -22.7, -22.25, -17.61], fs = Face.ring(ring), inner = ringOffset(ring, -BACK), I = (i: number): V3 => { const k = (i % fs.length) * 2; return [inner[k]!, ROOF, inner[k + 1]!]; };
  const rnd = rng(77), last = 5 + n; fs.forEach((f, i) => {
    const wins = (list: readonly (readonly [number, number])[]): void => mansard(g, hi, f, I(i), I(i + 1), list, i === 1 || (i >= 5 && i <= last + 1)); if (i === 4) return wins([]);
    if (i === 1) { front(g, hi, f, even(f.len, 5, 0.62, 0.8), TOP, true); wins([[5.4, 8], [10, 12.6], [14.6, 17.2]]); }
    else if (i === last + 1) { front(g, hi, f, [[1.7, 5.2], [5.9, 9.8], [10.5, 14.4], [15.1, 19]], TOP, true); wins([[2.6, 5], [8, 10.4], [13.4, 15.8]]); }
    else if (i >= 5 && i < last) { const glass = cuts[i - 5]![1], rows: [number, number][] = [[LOW + 0.1, 10.05], ...FLOORS.slice(2).map((v): [number, number] => [v + 0.35, v + H - 0.25])], six: [number, number] = [19.75, 21.15], holes = glass ? [rect(0, rows[0]![0], f.len, rows[0]![1]), rect(0, rows[1]![0], f.len, rows[3]![1]), rect(0, six[0], f.len, six[1])] : [];
      g.use(BRICK); if (!glass || !hi) sheet(g, f, rect(0, LOW - 0.3, f.len, TOP)); else { let v = LOW - 0.3; for (const h of [...holes, null]) { sheet(g, f, rect(0, v, f.len, h ? h[0]![1] : TOP)); if (!h) break; v = h[2]![1]; g.quad(f.p(0, h[0]![1], 0), f.p(f.len, h[0]![1], 0), f.p(f.len, h[0]![1], -0.22), f.p(0, h[0]![1], -0.22)); g.quad(f.p(0, v, -0.22), f.p(f.len, v, -0.22), f.p(f.len, v, 0), f.p(0, v, 0)); if (!cuts[i - 6]?.[1]) for (const q of holes) g.quad(f.p(0, q[0]![1], 0), f.p(0, q[0]![1], -0.22), f.p(0, q[2]![1], -0.22), f.p(0, q[2]![1], 0)); if (!cuts[i - 4]?.[1]) for (const q of holes) g.quad(f.p(f.len, q[0]![1], -0.22), f.p(f.len, q[0]![1], 0), f.p(f.len, q[2]![1], 0), f.p(f.len, q[2]![1], -0.22)); } } if (glass) { glazing(g, f, 0, f.len, [rows[0]!], rnd, 1, hi); glazing(g, f, 0, f.len, rows.slice(1), rnd, 1, hi); glazing(g, f, 0, f.len, [six], rnd, 1, hi); }
      g.use(BRICK); if (hi) slab(g, f, 0, TOP - 0.16, f.len, TOP, 0, 0.06, 'lr'); const j = i - 5; wins(!glass ? [] : hi ? ([4, 8, 12].includes(j) ? [[0, f.len]] : []) : [[f.len * 0.3, f.len * 0.7]]); }
    else if (i === last + 2) wins([]); else if (i === 2 || i === 3) { g.use(BRICK); const c = i === 2 ? 1.65 : 1, w = i === 2 ? 1.5 : 1.1; stonewall(g, hi, f, N, [0, TOP], [1, 2, 3, 4, 5].map((k) => op(c, w, SHOP + (k - 1) * H + 0.8, SHOP + k * H - 0.5, { n: 2, r: 0, sill: false, lite: true }))); wins(i === 2 ? [[1.2, 2.5]] : []); }
    else { const w: Op[] = []; if (f.len > 5 && i !== last) for (let k = 0; k < 6; k++) for (let u = 2.2; u < f.len - 1.6; u += 4.2) if (i || k > 1) w.push(op(u, 1.7, SHOP + k * H + 0.85, SHOP + k * H + 2.4, { n: 2, r: 0, sill: false, lite: true })); stonewall(g, hi, f, N, [0, TOP], w); wins([]); }
  }); g.use(M.asphalt); g.cap(inner, ROOF); g.use(L.panelGrey); g.box(-21, 25.9, -8.2, 10, 2.7, 9.4, 'y');
  // two steps down at the north end
  for (const [z0, z1, y] of [[-38.2, -31.2, TOP], [-43.34, -38.2, TOP - H]] as const) { Face.ring(ringRect(-11.57, z0, 12.16, z1)).forEach((f, i) => { if (i === 1) return; if (i === 3 && z0 > -40) { g.use(BRICK); sheet(g, f, rect(0, TOP - H, f.len, y)); return; } if (i === 2) front(g, hi, f, even(f.len, f.len > 6 ? 2 : 1, 0.6, 0.55), y, true, f.len > 6 ? 2 : 3); else { const w: Op[] = []; for (let k = 0; k < (y > 20 ? 6 : 5); k++) for (let u = 2.4; u < f.len - 1; u += 4.1) w.push(op(u, 1.7, SHOP + k * H + 0.85, SHOP + k * H + 2.4, { n: 2, r: 0, sill: false, lite: true })); stonewall(g, hi, f, N, [0, y], w); } }); g.use(M.asphalt); g.cap(ringRect(-11.57, z0, 12.16, z1), y - 0.02); if (!hi) continue; for (const f of Face.ring(ringRect(-11.4, z0 + 0.17, 12, z1 - 0.1))) { g.use(GL.rail); sheet(g, f, rect(0, y, f.len, y + 1)); sheet(g, f.back(-0.02), rect(0, y, f.len, y + 1)); g.use(FRAME); slab(g, f, 0, y + 1, f.len, y + 1.05, -0.05, 0.02); } }
}

/** Two curved storeys between tower and pavilion, with the door of the church. */
function entrance(g: Geo, hi: boolean): void {
  const kind: [number, 'wall' | 'glass' | 'door'][] = [[1.1, 'wall'], [2.75, 'glass'], [3.3, 'wall'], [6.1, 'door'], [6.6, 'wall'], [8.1, 'glass'], [9.6, 'glass'], [10.7128, 'wall']], pts = [curve(R0, 0), ...kind.map(([m]) => curve(R0, m))], back = [...pts].map((_, i): V2 => { const t = i / kind.length; return curve(R1 + 0.05, t * 14.1372); });
  kind.forEach(([, k], i) => {
    const [p, q] = [pts[i]!, pts[i + 1]!], f = F(p[0], p[1], q[0], q[1]), m = f.len / 2, ops: Op[] = k === 'glass' ? [op(m, f.len - 0.2, 0.3, 3.7, { n: 2, r: 0, sill: false, fill: GL.lobby, x: [0.8] }), op(m, f.len - 0.2, 4.7, 7.3, { n: 2, r: 0, sill: false })] : k === 'door' ? [op(m, 1.9, 0.15, 2.75, { k: 0.62, r: 0.2, fill: GL.lobby, sill: false, deep: 0.35, lite: true }), ...[-0.75, 0, 0.75].map((e) => op(m + e, 0.5, 5.2, 6.6, { k: 0.7, r: 0.12, fill: GL.warm, lite: true }))] : [];
    stonewall(g, hi, f, { ...N, trim: BAND }, [0, LOW + 0.15], ops); g.use(BAND); if (hi) { slab(g, f, 0, 4.1, f.len, 4.4, 0, 0.05, 'lr'); slab(g, f, 0, LOW - 0.05, f.len, LOW + 0.17, -0.2, 0.06, 'lr'); g.use(GL.rail); sheet(g, f, rect(0, LOW + 0.17, f.len, LOW + 1.1), [], -0.06); sheet(g, f.back(-0.08), rect(0, LOW + 0.17, f.len, LOW + 1.1)); g.use(FRAME); slab(g, f, 0, LOW + 1.1, f.len, LOW + 1.15, -0.1, -0.03, 'lr'); if (k === 'door') { g.use(CH.pine); for (const s of [-1, 1]) for (const e of [0.03, 0.82]) slab(g, f, m + s * e - 0.06, 0.15, m + s * e + 0.06, 2.7, -0.35, -0.26, 'tb'); slab(g, f, m - 0.95, 2.62, m + 0.95, 2.76, -0.35, -0.26, 'lr'); slab(g, f, m - 0.9, 0.15, m + 0.9, 0.7, -0.35, -0.29, 'lrb'); g.use(M.concrete); slab(g, f, m - 1.2, 0.02, m + 1.2, 0.15, -0.35, 0.5); } }
    g.use(M.concrete); const a = back[i]!, b = back[i + 1]!, y = LOW + 0.02; g.quad([p[0], y, p[1]], [q[0], y, q[1]], [b[0], y, b[1]], [a[0], y, a[1]]);
  });
}
/** Gabled pavilion on Bathurst Street. */
function pavilion(g: Geo, hi: boolean): void {
  const box = [8.04, -12, 12.24, -7.95] as const, eave = 15, tip = 17.3; Face.ring(ringRect(...box)).forEach((f, i) => { if (i === 3) return; const L0 = f.len, m = L0 / 2, full = i > 0, k = 0.8; g.use(BRICK); stonewall(g, hi, f, N, gabled(0, L0, 0, eave, tip), !full ? [] : [op(m, 2.3, 0.9, 3.7, { n: 2, r: 0, sill: false, fill: GL.lobby }), op(m, 1.25, 5.1, 8.2, { k, n: 2, r: 0, x: [0.35] }), ...[-0.62, 0, 0.62].map((e) => op(m + e, 0.38, 10.3, 12.3, { r: 0, lite: true })), op(m, 0.95, 13.5, 14.9, { k, r: 0, x: [0.4] })]); if (hi) { g.use(BAND); for (const y of [4.1, 9.35, 13]) slab(g, f, 0, y, L0, y + 0.16, 0, 0.05, 'lr'); } coping(g, f, -0.05, eave, m, tip, L0 + 0.05, BRICK, { w: 0.3, t: 0.24, d: 0.05, caps: false }); });
  steep(g, hi, N, [...box], eave, tip, 'z', [0, 0], 0); steep(g, hi, N, [...box], eave, tip, 'x', [0, 0], 0);
}

/** The tower of 1885. */
function tower(g: Geo, hi: boolean): void {
  const S = 2.3, E = 22.4, RIDGE = 27.7, holes = (i: number): Op[] => { const m = S, big = op(m, 1.55, 13.4, 18.1, { k: 0.95, n: 2, x: [0.33, 0.66], cusp: true, r: 0.2, deep: 0.34 }); return i === 3 ? [big] : i === 0 ? [big] : [big, op(m, 0.78, 6.4, 8.7, { k: 1, r: 0.18, x: [0.33, 0.66], deep: 0.28 }), ...(i === 2 ? [op(m, 1.7, 0.4, 2.9, { k: 0.95, n: 2, r: 0.24, deep: 0.4, fill: GL.warm, cusp: true, sill: false, x: [0.8] })] : [op(m - 0.62, 0.6, 1.7, 3.1, { k: 0.9, r: 0.16 }), op(m + 0.62, 0.6, 1.7, 3.1, { k: 0.9, r: 0.16 })])]; };
  Face.ring(ringRect(-S, -S, S, S)).forEach((f, i) => {
    const m = S, len = S * 2, gab = i % 2 === 0; stonewall(g, hi, f, T, gab ? [[0, 0], [len, 0], [len, 23.7], [m, RIDGE], [0, 23.7]] : [0, 23.75], [...holes(i), ...(gab ? [op(m - 0.3, 0.42, 24.5, 25.3, { k: 0.5, r: 0, lite: true }), op(m + 0.3, 0.42, 24.5, 25.3, { k: 0.5, r: 0, lite: true })] : [])]);
    // corners clasped by buttresses in three stages, courses of stone at the breaks
    g.use(CH.red); for (const u of [-0.24, len - 0.72]) for (const [v0, v1, d] of [[0, 9.9, 0.24], [9.9, 19.9, 0.16]] as const) { slab(g, f, u, v0, u + 0.96, v1, 0, d, 'tb'); g.use(CH.sand); g.quad(f.p(u, v1, d), f.p(u + 0.96, v1, d), f.p(u + 0.96, v1 + 0.3, 0.01), f.p(u, v1 + 0.3, 0.01)); g.use(CH.red); }
    if (!hi) { g.use(CH.red); slab(g, f, -0.24, 20.6, len + 0.24, E, 0, 0.24, 'lrb'); return; }
    plinth(g, f, -0.24, len + 0.24, 0.9, CH.sand, 0.3); g.use(CH.sand); for (const y of [5.5, 10, 12.55]) slab(g, f, 0.7, y, len - 0.7, y + 0.2, 0, 0.12, 'lr'); if (i !== 0) { for (let k = 0; k < 5; k++) { const c = m + (k - 2) * 0.6; g.use(CH.plum); sheet(g, f, lancet(c, 0.36, 10.75, 11.6, 0.9, 3), [], 0.012); g.use(CH.sand); hoop(g, f, c, 11.6, 0.19, 0.27, 0.05, 5, 0, 0, Math.PI); } }
    // larger arch of brick round the tall window, corbelled table under the eaves
    g.use(CH.plum); for (const [o, d] of [[1.12, 0.05], [1.38, 0.09]] as const) { const p = lancet(m, o * 2, 13.4, 18.1, 0.8, 5).slice(2), q = lancet(m, (o + 0.14) * 2, 13.4, 18.1, 0.8, 5).slice(2); for (let k = 0; k + 1 < p.length; k++) g.quad(f.p(p[k]![0], p[k]![1], d), f.p(q[k]![0], q[k]![1], d), f.p(q[k + 1]![0], q[k + 1]![1], d), f.p(p[k + 1]![0], p[k + 1]![1], d)); }
    corbels(g, f, -0.24, len + 0.24, 20.9, 0.4, CH.red, { d: 0.14, h: 0.5, round: true }); g.use(CH.red); slab(g, f, -0.24, 21.1, len + 0.24, E, 0, 0.24, 'lr'); g.use(CH.sand); slab(g, f, -0.3, E, len + 0.3, E + 0.16, 0, 0.3, 'lrb'); g.quad(f.p(-0.3, E + 0.16, 0.3), f.p(len + 0.3, E + 0.16, 0.3), f.p(len, E + 0.4, 0), f.p(0, E + 0.4, 0));
    if (gab) { corbels(g, f, 0.2, len - 0.2, 23.75, 0.34, CH.red, { d: 0.07, h: 0.3 }); g.use(CH.sand); hoop(g, f, m, 25.3, 0.62, 0.78, 0.07, 9, 0, 0, Math.PI); }
  });
  for (const f of [F(-S, -S, -S, S), F(S, S, S, -S)]) coping(g, f, -0.1, 23.6, S, RIDGE + 0.12, S * 2 + 0.1, CH.sand, { w: 0.42, t: 0.24, d: 0.1 }); steep(g, hi, T, [-S + 0.25, -S, S - 0.25, S], 23.7, RIDGE - 0.05, 'x', [0, 0], 0.15);
  // stair turret on the corner to the crossing, with the copper spire
  const x = S - 0.2, z = S - 0.2, a = 0.62; g.use(CH.red); oct(g, x, z, [[0.2, 20.3], [a, 21.1], [a, 25.9]]); g.use(CH.sand); oct(g, x, z, [[a, 25.6], [a + 0.12, 25.7], [a + 0.12, 25.95], [a - 0.05, 26.05]]); if (hi) { oct(g, x, z, [[a, 23.6], [a + 0.08, 23.66], [a + 0.08, 23.8], [a, 23.86]]); g.use(CH.dark); for (const [nx, nz] of [[1, 0], [0, 1]] as const) sheet(g, new Face([x + nx * a - nz * 0.3, 0, z + nz * a - nx * -0.3], nz, -nx, 0.6), lancet(0.3, 0.16, 24.3, 25.1, 0.8, 2), [], 0.02); }
  g.use(CH.copper); oct(g, x, z, [[a + 0.1, 26.02], [0.42, 27.1], [0.04, 31.6]]); g.use(CH.iron); g.cylinder([x, 31.4, z], [x, 32.7, z], 0.045, 0.02, 4, false);
}
function build(hi: boolean): Geo { const g = new Geo(); flats(g, hi); entrance(g, hi); pavilion(g, hi); tower(g, hi); return clean(g); }

const FOOT = [-28.52, -17.61, -28.52, 4.92, -4.54, 4.92, -4.54, 2.54, 2.54, 2.54, 2.54, -2.5, 1.18, -2.52, ...curve(R0, 3.6), ...curve(R0, 7.2), 8.04, -9.33, 8.04, -7.95, 12.15, -7.95, 12.16, -43.34, -11.57, -43.34, -11.57, -22.7, -18.69, -22.7, -22.25, -17.61];
export const collegeStreetUnited: LandmarkDef = {
  id: 'college-street-united', name: 'College Street United Church', blurb: 'The tower of 1885 kept its corner when the church behind it gave way to flats; the congregation still meets at its foot.', x: OX, z: OZ, yaw: YAW,
  clear: [W(FOOT)], view: lookFrom(-1757, -1624, -1784, -1652), build: () => ({ geo: build(true), far: build(false), lights: [{ pos: [4.6, 3.6, -6], color: [1, 0.82, 0.56], intensity: 7, range: 8 }], solid: [W(FOOT)] }),
};
