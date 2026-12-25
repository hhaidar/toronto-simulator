/** Everything over the terrace of the Canadian Broadcasting Centre: white attic, red studio, green lift tower, lift tower on John Street, the three glass ridges over the atrium, plant, dishes. */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { C, CORE, CUBE, F, H, LEAN, NOTCH, OPEN, STOREY, WELL } from './cbc-plan.ts';
import { cut, dish, gem, lines, mast, within } from './cbc-parts.ts';
import { hall } from './halls.ts';
import { Face, beam, lerp, ringOffset, ringRect, slab, sweep } from './kit.ts';

const { roof: R, terrace: T, attic: A } = H, CLEAR = hall('sail');
/** Box with a roof of gravel and a rim round it. */
function box(g: Geo, r: number[], y0: number, y1: number, wall: number, rim = 0.3, cap: number = C.gravel): void { g.use(wall).extrude(r, y0, y1, { top: false }); if (!rim) { g.use(cap).cap(r, y1); return; } sweep(g, r, true, [[0, y1], [-0.25, y1], [-0.25, y1 - rim]]); g.use(cap).cap(r, y1 - rim); }
/** Attic: walked with the roof on the left. The east side stands back from the terrace and curves round the dishes. */
const CURVE = [-579.82, 101.5, -579.78, 73.93, -577.7, 73, -575.5, 71, -573.6, 67.8, -572.5, 64.6, -572.1, 61.5, -572.1, 26, -572.1, 7.8], ATTIC = [-674.7, 125.5, -652, 125.5, -652, 107.7, -596, 107.7, -596, 101.5, ...CURVE, -674.7, 7.8];
/** Plant block between John Street and the red studio. */
const BLOCK = [-666.5, 26, -666.5, 100, -629.7, 100, -629.7, 26], TOP = 57.8, TOWER = ringRect(-676.9, 45.2, -667, 60.3), HUT = ringRect(-669, 59.3, -661.6, 67);

/** Middle of the ridges: along (0.838, 0.546), 12.5 m from valley to valley. */
const D: V2 = [0.838, 0.546], N: V2 = [-0.546, 0.838], VALLEY = 365.9, WIDE = 12.52, EAVES = 51.3, RISE = 3, high = (x: number, z: number): number => { const t = (x * N[0] + z * N[1] - VALLEY) / WIDE, k = t - Math.floor(t); return EAVES + RISE * (1 - Math.abs(k * 2 - 1)); };
const EDGE = ringOffset(WELL, 0.45);
function skylight(g: Geo, hi: boolean): void {
  g.use(C.white); sweep(g, WELL, true, [[0.75, R - 0.2], [0.75, EAVES - 0.35], [0.45, EAVES - 0.35]]);
  // wall under the ends of the ridges: it rises and falls with them
  const n = WELL.length / 2, P2 = (p: V2, o = 0): V3 => [p[0], high(p[0], p[1]) + o, p[1]]; for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a: V2 = [WELL[i * 2]!, WELL[i * 2 + 1]!], b: V2 = [WELL[j * 2]!, WELL[j * 2 + 1]!], ta = a[0] * N[0] + a[1] * N[1], tb = b[0] * N[0] + b[1] * N[1], ts = [0]; for (let k = -2; k < 8; k++) { const t = (VALLEY + (k * WIDE) / 2 - ta) / (tb - ta); if (t > 0.001 && t < 0.999) ts.push(t); } ts.sort((p, q) => p - q); ts.push(1);
    for (let k = 0; k + 1 < ts.length; k++) { const p: V2 = [lerp(a[0], b[0], ts[k]!), lerp(a[1], b[1], ts[k]!)], q: V2 = [lerp(a[0], b[0], ts[k + 1]!), lerp(a[1], b[1], ts[k + 1]!)], u = P2(p, 0.1), w = P2(q, 0.1), y0 = EAVES - 0.35, out = (t: number, y: number): V3 => [lerp(EDGE[i * 2]!, EDGE[j * 2]!, t), y, lerp(EDGE[i * 2 + 1]!, EDGE[j * 2 + 1]!, t)], U = out(ts[k]!, u[1]), W = out(ts[k + 1]!, w[1]); g.use(C.white); g.quad(out(ts[k]!, y0), out(ts[k + 1]!, y0), W, U); g.quad(U, W, w, u); if (hi) g.quad(w, [w[0], T, w[2]], [u[0], T, u[2]], u); }
  }
  for (let k = -1; k < 4; k++) {
    const c = VALLEY + k * WIDE, o: V2 = [N[0] * c, N[1] * c], at = (t: number, s: number, up: number): V3 => { const x = o[0] + N[0] * t + D[0] * s, z = o[1] + N[1] * t + D[1] * s; return [x, high(x, z) + up, z]; }, run = within(WELL, o, D);
    // valley beams, wide enough to walk on
    if (run) { g.use(C.white); beam(g, at(0, run[0], -0.1), at(0, run[1], -0.1), 1.25, 0.7); if (hi) { g.use(C.frame); beam(g, at(0, run[0], 0.27), at(0, run[1], 0.27), 0.16, 0.05); } }
    for (const [t0, t1] of [[0, WIDE / 2], [WIDE / 2, WIDE]] as const) {
      const part = cut(cut(WELL, N, c + t0), N, c + t1, -1); if (part.length < 6) continue; if (hi) { g.use(CLEAR); g.cap(part, high); }
      g.use(C.white); const m = hi ? 5 : 2; for (let i = 1; i <= m; i++) { const t = t0 === 0 ? (i / m) * t1 : t0 + ((i - 1) / m) * (t1 - t0); if (t0 > 0 && i === 1) continue; const q = within(part, [o[0] + N[0] * t * (i === m && t0 === 0 ? 0.9999 : 1), o[1] + N[1] * t * (i === m && t0 === 0 ? 0.9999 : 1)], D); if (q) beam(g, at(t, q[0], 0.03), at(t, q[1], 0.03), i === m && t0 === 0 ? 0.2 : 0.07, 0.12, [0, 1, 0], false); }
      const step = hi ? 1.55 : 4.65, w = within(part, [o[0] + N[0] * ((t0 + t1) / 2), o[1] + N[1] * ((t0 + t1) / 2)], D); if (!w) continue; for (let s = Math.ceil((w[0] - 6) / step) * step; s < w[1] + 6; s += step) { const q = within(part, [o[0] + D[0] * s, o[1] + D[1] * s], N); if (q) beam(g, at(q[0], s, 0.02), at(q[1], s, 0.02), 0.07, 0.1, [0, 1, 0], false); }
    }
  }
}
/** Fans in a row on a plant box. */
function fans(g: Geo, x: number, y: number, z: number, r: number): void { g.use(C.frame); g.lathe(x, z, [[r, y], [r, y + 0.28]], 14); g.lathe(x, z, [[r * 0.97, y + 0.28], [r * 0.97, y]], 14); g.disc([x, y + 0.02, z], [0, 1, 0], r * 0.97, 14); g.use(C.white); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = r * 0.17; g.quad([x + c * 0.12 - s * w, y + 0.1, z + s * 0.12 + c * w], [x + c * r * 0.9 - s * w, y + 0.1, z + s * r * 0.9 + c * w], [x + c * r * 0.9 + s * w, y + 0.2, z + s * r * 0.9 - c * w], [x + c * 0.12 + s * w, y + 0.2, z + s * 0.12 - c * w]); } }
function plant(g: Geo, hi: boolean): void {
  // two cooling towers on Wellington Street, four units over the front, four in the court beside the studio
  for (const x of [-662.6, -653.9]) { g.use(C.grey); g.box(x, R + 2.3, 13.8, 5.4, 4.2, 11.4, 'Y'); if (hi) { for (const z of [10.3]) for (const dx of [-1.25, 1.25]) fans(g, x + dx, R + 4.4, z, 1.1); g.use(C.redDark); for (const z of [14.6, 17.4]) g.box(x, R + 4.43, z, 4.8, 0.06, 2.2, 'Y'); g.use(C.frame); for (const v of [0.9, 2, 3.1]) for (const s of [-1, 1]) g.box(x + s * 2.72, R + v, 13.8, 0.05, 0.12, 11.2, 'y'); } }
  for (const x of [-610, -605.1, -592.7, -584.8]) { g.use(C.grey); g.box(x, R + 1.9, 95.3, 3.3, 2.6, 7.4, ''); g.use(C.white); for (const z of [92, 95.3, 98.6]) for (const s of [-1, 1]) g.box(x + s * 1.75, R + 1.6, z, 0.18, 3.3, 0.18, 'Y'); if (hi) { for (const v of [0.75, 3.25]) for (const s of [-1, 1]) g.box(x + s * 1.75, R + v, 95.3, 0.14, 0.16, 7.2, ''); g.use(C.frame); for (let i = 0; i < 9; i++) g.box(x, R + 3.23, 92.2 + i * 0.78, 3, 0.05, 0.4, 'Y'); g.use(C.steel); g.tube([[x, R + 1, 99.1], [x, R + 1, 100.3], [x + 1.6, R + 0.5, 100.3], [x + 3.2, R + 0.5, 100.3]], 0.16, 6); } }
  for (const [x, z] of [[-659.3, 73.6], [-659.3, 76.8], [-659.4, 80.3], [-659.4, 83.2]] as const) { g.use(C.grey); g.box(x, TOP + 1.6, z, 4.2, 1.7, 2.1, 'Y'); if (hi) { for (const e of [-1.05, 1.05]) fans(g, x + e, TOP + 2.45, z, 0.82); g.use(C.white); for (const e of [-1, 1]) g.box(x + e * 1.8, TOP + 0.3, z, 0.12, 1, 1.9, ''); } }
  if (!hi) return; g.use(C.steel); for (const x of [-664.8, -664, -663.2]) g.tube([[x, TOP + 0.7, 72], [x, TOP + 0.7, 87.2], [x, TOP, 87.2]], 0.17, 6); g.use(C.white); for (let i = 0; i < 5; i++) g.box(lerp(-617.5, -598, i / 4), T + 2.6, 107.76, 3.2, 1.1, 0.06, 'z'); for (const [x, z] of [[-668.5, 100], [-600, 12.5], [-640, 14], [-603, 104.4], [-588, 87], [-576.5, 92], [-622, 86]] as const) { g.use(C.grey); g.box(x, R + 0.45, z, 1.1, 0.9, 0.9, 'Y'); g.cylinder([x + 1.6, R - 0.3, z + 0.4], [x + 1.6, R + 0.9, z + 0.4], 0.12, 0.12, 6, 'top'); }
}

export function roof(g: Geo, hi: boolean): void {
  // terrace behind the parapet, attic, higher rim along John and Wellington Street, curved screen of the dishes
  g.use(C.gravel).cap([F.w + 0.6, F.s - 0.6, F.e - 0.6, F.s - 0.6, F.e - 0.6, F.n + 0.6, F.w + 0.6, F.n + 0.6], T + 0.02, true, [OPEN, NOTCH]); g.use(C.rib).extrude(ATTIC, T, R + 0.35, { top: false }); sweep(g, ATTIC, true, [[0, R + 0.35], [-0.3, R + 0.35], [-0.3, R]]); g.use(C.gravel).cap(ATTIC, R, true, [OPEN]);
  const rim = [-572.1, 26, -572.1, 7.8, -674.7, 7.8, -674.7, 125.5, -652, 125.5]; g.use(C.rib); sweep(g, rim, false, [[0.02, R - 0.4], [0.02, A - 0.12]]); sweep(g, rim, false, [[-0.35, A], [-0.35, R]]); g.use(C.white); sweep(g, rim, false, [[0.02, A - 0.12], [0.07, A - 0.12], [0.07, A], [-0.35, A]]);
  const bow = CURVE.slice(2, 16); g.use(C.rib); sweep(g, bow, false, [[0.02, R - 0.4], [0.02, 51.7], [-0.25, 51.7], [-0.25, R]]);
  // rim round the opening over the empty bay, louvred boxes along John Street, seams of the roofs
  g.use(C.con); for (const [x0, z0, x1, z1] of [[-566.45, 102.3, -570.02, 97.06], [-570.02, 97.06, -566.45, 94.8]] as const) beam(g, [x0, T + 0.2, z0], [x1, T + 0.2, z1], 0.4, 0.5); for (let i = 0; i < 5; i++) { const z = 64.8 + i * 7.4; g.use(C.grey); g.box(-671.4, R + 1.5, z + 3.2, 4.6, 3, 6.6, 'Y'); if (hi) { g.use(C.white); for (let k = 0; k < 5; k++) g.box(-673.74, R + 0.55 + k * 0.5, z + 3.2, 0.06, 0.2, 6.2, 'x'); } }
  if (hi) { g.use(C.seam); for (const [a, b, y] of [[[-641.3, 93], [-638.2, 125], 62.865], [[-661.3, 113.8], [-622.1, 104.9], 62.865], [[-630, 40.7], [-630, 60], 71.005], [[-630, 60], [-615.3, 60], 71.005], [[-615.6, 26.2], [-575.9, 18.4], 62.525], [[-598.5, 38.9], [-601, 7.6], 62.525]] as const) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / d) * 0.1, nz = ((b[0] - a[0]) / d) * 0.1; g.quad([a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], [a[0] - nx, y, a[1] - nz]); } }
  // plant block, its northern rim, screen round the chillers
  box(g, BLOCK, R, TOP, C.grey, 0); g.use(C.white); sweep(g, [-629.7, 26, -666.5, 26, -666.5, 36.5], false, [[0.03, TOP - 0.3], [0.03, TOP + 1.2], [-0.25, TOP + 1.2], [-0.25, TOP]]);
  const pen = [-666.6, 71.5, -666.6, 89.4, -649, 89.4, -649, CUBE.z1]; g.use(C.grey); sweep(g, pen, false, [[0.02, TOP - 0.2], [0.02, 64.5], [-0.3, 64.5], [-0.3, TOP]]); if (hi) { const f = Face.from(-666.6, 89.4, -649, 89.4); g.use(C.white); for (let i = 0; i < 4; i++) slab(g, f, 1.6 + i * 3.75, 60.1, 5.2 + i * 3.75, 61.1, 0.02, 0.07, 'b'); }
  // the studio in red metal
  const cube = ringRect(CUBE.x0, CUBE.z0, CUBE.x1, CUBE.z1); g.use(C.red).extrude(cube, R, CUBE.y1, { top: false }); sweep(g, cube, true, [[0, CUBE.y1], [0.06, CUBE.y1], [0.06, CUBE.y1 + 0.16], [-0.35, CUBE.y1 + 0.16], [-0.35, CUBE.y1 - 0.25]]); g.use(C.gravel).cap(cube, CUBE.y1 - 0.25);
  const south = Face.from(CUBE.x0, CUBE.z1, CUBE.x1, CUBE.z1); gem(g, hi, south, 27.95, 66, 3.75, C.gem, 0.05, 0.25);
  if (hi) { g.use(C.redDark); for (const f of Face.ring(cube)) { const n = Math.round(f.len / 1.8); for (let i = 1; i < n; i++) { const u = (i / n) * f.len; g.quad(f.p(u - 0.025, R, 0.012), f.p(u + 0.025, R, 0.012), f.p(u + 0.025, CUBE.y1, 0.012), f.p(u - 0.025, CUBE.y1, 0.012)); } } g.use(C.frame); for (const [x, z] of [[-646, 46], [-620, 46], [-634, 78], [-620, 78]] as const) g.cylinder([x, CUBE.y1 - 0.3, z], [x, CUBE.y1 + 0.5, z], 0.14, 0.14, 6, 'top'); }
  // green lift tower: from the floor of the atrium through the glass
  box(g, CORE, 0.2, 59.7, C.green, 0.3); if (hi) { g.use(C.black); for (const f of Face.ring(CORE)) if (f.len > 6) for (let v = 9; v < 48; v += STOREY / 2) for (const u of [f.len / 2 - 1.7, f.len / 2 + 0.6]) slab(g, f, u, v, u + 1.1, v + 1.15, 0, 0.02); }
  // silver tower on John Street with the emblem, the higher one behind it
  box(g, TOWER, H.soffit, 60.8, C.silver, 0.3); box(g, HUT, R, 69.2, C.silver, 0.3); const west = Face.from(-676.9, 45.2, -676.9, 60.3); gem(g, hi, west, 9.6, 55, 2.25, C.gem, 0.04, 0.22); if (hi) for (const f of Face.ring(TOWER)) { const n = Math.round(f.len / 1.52), v: [number, number, number][] = [], u: [number, number, number][] = []; for (let y = 9.2; y < 60; y += 3.05) v.push([y, 0, f.len]); for (let i = 1; i < n; i++) u.push([(i / n) * f.len, H.soffit, 60.8]); lines(g, f, u, v, 0.006, 0.012); }
  for (const r of [ringRect(-603, 38.3, -592.9, 48.2), ringRect(-603, 83.7, -592.8, 91.9)]) box(g, r, R, 54, C.grey, 0.3);
  skylight(g, hi); plant(g, hi);
  // roof of the drum: gravel and a rim
  dish(g, hi, -582, 57, 119.8, 3.8, -28, 42, 53.1); dish(g, hi, -589.4, 56.2, 109, 2.5, -12, 46, 53.1); dish(g, hi, -575.8, 55.7, 118.4, 1.4, 20, 38, 53.1); dish(g, hi, -588.7, 54.6, 117, 1, -40, 40, 53.1); dish(g, hi, -603.4, 48.8, 118.6, 3.9, -48, 34, T);
  dish(g, hi, -574.8, 55, 49.3, 3, -18, 38, R); dish(g, hi, -575.4, 55, 64, 3.2, -35, 40, R); dish(g, hi, -573.4, 52.8, 82, 2.1, -30, 42, T); dish(g, hi, -583.9, 53.4, 44.4, 2.1, 15, 44, R); dish(g, hi, -672.6, 54.6, 105, 2.4, -72, 28, R); dish(g, hi, -672.4, 54.6, 113, 2.4, -52, 30, R); dish(g, hi, -671.5, 51.6, 119.6, 0.95, -20, 38, R);
  dish(g, hi, -662.2, 61.8, 39.3, 2.45, -62, 34, TOP); dish(g, hi, -658.4, 61.6, 44.6, 2.45, -48, 36, TOP); dish(g, hi, -656.4, 61.6, 50.6, 2.45, -40, 38, TOP); dish(g, hi, -656.8, 61.6, 57, 2.45, -14, 40, TOP);
  mast(g, hi, -668.2, 57.6, 60.6, 74, 0.6); mast(g, hi, -661, 34, TOP, 71, 0.6); mast(g, hi, -578.5, 57, R, 57.4, 0.7); mast(g, hi, -577, 20, R, 57, 0.5); mast(g, hi, -575, 15, R, 56.4, 0.5);
  // handrail along the head of the leaning glass
  if (hi) { g.use(C.white); const y = LEAN.y1; beam(g, [LEAN.head - 0.05, y + 0.06, LEAN.z0], [LEAN.head - 0.05, y + 0.06, LEAN.z1], 0.4, 0.16); }
}
