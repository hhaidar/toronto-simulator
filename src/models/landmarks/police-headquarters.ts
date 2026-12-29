/**
 * Toronto Police Headquarters, 40 College Street (Shore Tilbe Henschel Irwin Peters, 1988): terraces of pink granite that step up from the street in squares of nine metres,
 * dark polished bands between lighter panels, blue frames and roofs, walls of glass blocks, a blue dome over the inner corner. An eight-sided tower stands at Bay Street, a
 * granite colonnade with a pyramid roof at College Street. Heights of the terraces from the city's massing, storeys and windows from photographs.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { grid, street, windows, type Bay, type Fill } from './carlton-walls.ts';
import { plain } from './campus-modern.ts';
import { arch, beam, clean, Face, lookFrom, rect, reveal, ringRect, sheet, shift, slab, text } from './kit.ts';
import { flag } from './dress.ts';
import { hash } from './masonry.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = 126, OZ = -1628;
const PINK = defineMaterial('lm.phq.granite', { color: [0.56, 0.45, 0.39], rough: 0.62, tex: 'granite' }), DARK = defineMaterial('lm.phq.band', { color: [0.345, 0.245, 0.21], rough: 0.32, tex: 'granite' }), PALE = defineMaterial('lm.phq.stripe', { color: [0.61, 0.5, 0.43], rough: 0.6 }), BLUE = defineMaterial('lm.phq.blue', { color: [0.1, 0.2, 0.34], rough: 0.5 }), ROOF = defineMaterial('lm.phq.roof', { color: [0.27, 0.4, 0.5], rough: 0.6 }), SEAM = defineMaterial('lm.phq.seam', { color: [0.37, 0.51, 0.61], rough: 0.45 }), DECK = defineMaterial('lm.phq.deck', { color: [0.38, 0.36, 0.345], rough: 0.95, tex: 'roof_gravel' });
const BLOCK = defineMaterial('lm.phq.blocks', { color: [0.5, 0.57, 0.52], rough: 0.2, noSnow: true, emissive: [1, 0.9, 0.7], emit: 0.7, channel: Emit.Interior }), JOINT = defineMaterial('lm.phq.joints', { color: [0.27, 0.32, 0.3], rough: 0.8 }), SKY = defineMaterial('lm.phq.skylight', { color: [0.34, 0.45, 0.53], rough: 0.12, noSnow: true });

/** Storey lines; the squares of the terraces: lines of the grid and how high every square is. The lowest terrace fills the triangle to the slanting front. */
const LINES = [5.55, 9.3, 13.05, 16.8, 20.55, 24.3, 28.05, 31.8, 35.55, 39.3, 43.05], X = [-13, -4, 5, 14, 23, 32, 41], Z = [-29, -26, -20, -10.5, -1.5, 7.4, 16.5, 25.5, 34.4], LOW = 13.05;
const H = [[0, 13.05, 13.05, 13.05, 20.55, 20.55], [0, 13.05, 28.05, 28.05, 20.55, 20.55], [39.3, 39.3, 39.3, 35.55, 31.8, 28.05], [39.3, 39.3, 39.3, 31.8, 31.8, 24.3], [39.3, 39.3, 39.3, 24.3, 16.8, LOW], [35.55, 31.8, 24.3, 24.3, 16.8, 0], [31.8, 31.8, 24.3, 16.8, 0, 0], [31.8, 31.8, 24.3, 0, 0, 0]] as const;
/** What stands beside a square: another one, the tower at Bay Street, the low terrace, nothing. */
const near = (r: number, c: number): number => { if (c < 0) return r === 2 || r === 3 ? 43 : r === 4 ? 31.8 : 0; if (r < 0 || r > 7 || c > 5) return 0; return H[r]![c]! || ((r === 5 && c === 5) || (r === 6 && c === 4) || (r === 7 && c === 3) ? LOW : 0); };
const FILL: Fill = { frame: BLUE, depth: 0.22, nu: 2, nv: 1, bar: 0.09 };

/** Dark bands at the storeys with a pale stripe in them, dark posts at both ends. */
function bands(g: Geo, hi: boolean, f: Face, y0: number, y1: number): void {
  g.use(DARK); for (const v of [...LINES.filter((l) => l > y0 + 1 && l < y1 - 1), y1]) plain(g, f, Math.max(y0, v - 0.62), v === y1 ? y1 : v + 0.28, 0, f.len, 0.03); if (!hi) return; for (const [a, b] of [[0, 0.5], [f.len - 0.5, f.len]] as const) plain(g, f, y0, y1, a, b, 0.045); g.use(PALE); for (const v of [...LINES.filter((l) => l > y0 + 1 && l < y1 - 1), y1]) plain(g, f, v - 0.28, v - 0.12, 0, f.len, 0.06);
}
/** Glass blocks between granite: the joints are drawn so far apart that they still show from the street. */
function blocks(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, d = 0.05): void { g.use(BLOCK); plain(g, f, v0, v1, u0, u1, d); if (!hi) return; g.use(JOINT); const n = Math.round((u1 - u0) / 0.62), m = Math.round((v1 - v0) / 0.62); for (let i = 1; i < n; i++) { const u = u0 + ((u1 - u0) * i) / n; plain(g, f, v0, v1, u - 0.018, u + 0.018, d + 0.012); } for (let i = 1; i < m; i++) { const v = v0 + ((v1 - v0) * i) / m; plain(g, f, v - 0.018, v + 0.018, u0, u1, d + 0.016); } }
/** One square's wall over whatever stands in front of it. 'bays' = slit, broad window, slit; 'three' = three equal windows; 'blocks' = walls of glass blocks. */
function wall(g: Geo, hi: boolean, f: Face, y0: number, y1: number, kind: 'bays' | 'three' | 'blocks' | 'blank', ground: readonly Bay[] = []): void {
  const base = y0 < 1 ? LINES[0]! : y0; if (y0 < 1) street(g, hi, f, base, ground, PINK, { frame: BLUE, depth: 0.45 }); const c = f.len / 2, floors = [y0 < 1 ? LINES[0]! : y0, ...LINES.filter((l) => l > y0 + 1 && l < y1 - 1)].filter((v, i, a) => a.indexOf(v) === i), w = Math.min(3.7, f.len - 4.4), row = floors.map((v) => [v + 0.72, v + 2.95] as const), wide = kind === 'three' && !hi ? grid([c], 5, row) : kind === 'three' ? grid(f.len > 7 ? [c - 2.2, c, c + 2.2] : [c - 1.1, c + 1.1], 1.3, row) : kind === 'bays' && w > 0.8 ? grid([c], w, row) : [];
  windows(g, hi, f, 0, base, f.len, y1, PINK, wide, FILL); if (hi && (kind === 'bays' || kind === 'blocks')) for (const [a, b] of row) for (const u of [1.05, f.len - 1.05]) { g.use(hi && hash(u + f.o[0], a) > 0.7 ? GL.dim : GL.dark); plain(g, f, a, b, u - 0.42, u + 0.42, 0.02); if (hi && f.len > 6) { g.use(BLUE); plain(g, f, b - 0.12, b, u - 0.42, u + 0.42, 0.035); } }
  if (kind === 'blocks') for (const [a, b] of row) blocks(g, hi, f, 1.75, f.len - 0.75, a - 0.1, b + 0.05); bands(g, hi, f, y0 < 1 ? 0 : y0, y1);
}
function terraces(g: Geo, hi: boolean): void {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) {
    const h = H[r]![c]!, x0 = X[c]!, x1 = X[c + 1]!, z0 = Z[r]!, z1 = Z[r + 1]!; if (!h) continue; g.use(DECK).cap(ringRect(x0, z0, x1, z1), h);
    Face.ring(ringRect(x0, z0, x1, z1)).forEach((f, i) => {
      const [dr, dc] = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[i]!, y0 = near(r + dr, c + dc); if (y0 >= h - 0.1) return; const inner = r === 4 && c === 2 && i < 3, party = (c === 0 && i === 0) || (c === 5 && i === 2 && r < 5), shop: Bay[] = f.len < 7 ? [] : i === 3 && r < 2 ? [{ u0: 1.6, u1: f.len - 1.6, h: 4.5, kind: 'shop', n: 4 }] : r === 7 && c === 2 && i === 1 ? [{ u0: 1.4, u1: 7.6, h: 4.5, kind: 'doors', n: 3 }] : [{ u0: 1.3, u1: f.len - 1.3, h: 4.5, kind: 'shop', n: 4 }];
      wall(g, hi, f, y0, h, party ? 'blank' : inner && y0 > 20 ? 'blocks' : r < 2 && c > 1 ? 'three' : 'bays', party ? [] : shop); g.use(DARK); if (!hi) return; slab(g, f, 0, h, f.len, h + 0.32, -0.42, 0.045, 'lrb'); g.quad(f.p(f.len, h, -0.42), f.p(0, h, -0.42), f.p(0, h + 0.32, -0.42), f.p(f.len, h + 0.32, -0.42)); { g.use(BLUE); beam(g, f.p(0, h + 0.55, -0.2), f.p(f.len, h + 0.55, -0.2), 0.07, 0.07, [0, 1, 0], false); for (const u of [0.4, f.len / 2, f.len - 0.4]) slab(g, f, u - 0.03, h + 0.32, u + 0.03, h + 0.55, -0.23, -0.17, 'tb'); }
    });
  }
}
/** Slanting front to the forecourt: one storey of glass blocks carried by posts over two storeys that stand back. */
function slant(g: Geo, hi: boolean): void {
  const f = Face.from(14, 34.4, 41, 7.4), back = f.sub(0, f.len, 0, -5), y = LINES[1]!, c = f.len / 2; g.use(DECK).cap([14, 34.4, 41, 7.4, 41, -1.5, 32, -1.5, 32, 7.4, 23, 16.5, 23, 25.5, 14, 25.5], LOW); g.use(PINK); plain(g, f, y - 0.5, LOW + 0.9); g.use(DARK); for (const [a, b] of [[y - 0.5, y + 0.35], [LOW - 0.6, LOW + 0.15], [LOW + 0.72, LOW + 0.95]] as const) plain(g, f, a, b, 0, f.len, 0.03); g.quad(f.p(f.len, LOW, -0.35), f.p(0, LOW, -0.35), f.p(0, LOW + 0.95, -0.35), f.p(f.len, LOW + 0.95, -0.35)); g.quad(f.p(0, LOW + 0.95, 0.03), f.p(f.len, LOW + 0.95, 0.03), f.p(f.len, LOW + 0.95, -0.35), f.p(0, LOW + 0.95, -0.35));
  for (const [a, b] of [[0.9, c - 0.9], [c + 0.9, f.len - 0.9]] as const) { g.use(BLUE); plain(g, f, y + 0.45, LOW - 0.7, a, b, 0.03); blocks(g, hi, f, a + 1.9, b - 1.9, y + 0.6, LOW - 0.75, 0.06); g.use(GL.dark); for (const u of [a + 0.1, b - 1.8]) plain(g, f, y + 0.6, LOW - 0.8, u, u + 1.7, 0.06); }
  g.use(DARK); g.quad(f.p(0, y - 0.5, -9), f.p(f.len, y - 0.5, -9), f.p(f.len, y - 0.5, 0), f.p(0, y - 0.5, 0)); for (const u of [0.1, c - 0.6, f.len - 1.3]) { slab(g, f, u, 0, u + 1.2, y - 0.5, -1.2, 0.03, 'tb'); g.quad(f.p(u + 1.2, 0, -1.2), f.p(u, 0, -1.2), f.p(u, y - 0.5, -1.2), f.p(u + 1.2, y - 0.5, -1.2)); }
  // the wall that stands back: glass with blue frames, steel bars below, a rounded bay of glass blocks
  street(g, hi, back, 5, [{ u0: 6, u1: 12, h: 4.4, kind: 'shop', n: 4 }, { u0: 23, u1: 28, h: 4.4, kind: 'doors', n: 3 }, { u0: 29, u1: 33, h: 4.4, kind: 'shop', n: 3 }], PINK, { frame: BLUE, u0: 4, u1: f.len - 4 }); g.use(BLUE); plain(g, back, 5, y - 0.5, 4, f.len - 4); g.use(GL.warm); for (let i = 0; i < 8; i++) plain(g, back, 5.75, y - 0.7, 4.4 + i * 3.75, 7.9 + i * 3.75, 0.03);
  const p = back.p(17.5, 0, -1), n = hi ? 12 : 5, r = 4.2, a0 = Math.atan2(back.nz, back.nx), ring = Array.from({ length: n + 1 }, (_, i): V2 => { const a = a0 + Math.PI / 2 - (Math.PI * i) / n; return [p[0] + Math.cos(a) * r, p[2] + Math.sin(a) * r]; }); ring.slice(1).forEach((q, i) => { const e = Face.from(ring[i]![0], ring[i]![1], q[0], q[1]); g.use(DARK); plain(g, e, 0, 0.45); plain(g, e, 4.5, 5.2); g.use(BLUE); plain(g, e, 0.45, 0.6); blocks(g, hi, e, 0, e.len, 0.6, 4.5, 0); }); g.use(DARK).cap(ring.flat(), 5.2);
}
/** Hipped blue roof from a ring of points to a ridge or a tip, with standing seams. */
function hips(g: Geo, hi: boolean, ring: readonly V2[], y: number, tip: (p: V2) => V3, step = 1): void { ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!, A: V3 = [a[0], y, a[1]], B: V3 = [b[0], y, b[1]], C = tip(b), D = tip(a); g.use(ROOF); if (Math.hypot(C[0] - D[0], C[2] - D[2]) < 0.02) g.face3(A, B, C); else g.quad(A, B, C, D); if (!hi) return; g.use(SEAM); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step); for (let k = 0; k <= n; k++) { const t = k / n, e = 0.045 / Math.hypot(b[0] - a[0], b[1] - a[1]), P = (s: number, p: V3, q: V3): V3 => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s + 0.05, p[2] + (q[2] - p[2]) * s], lo = Math.max(0, t - e), up = Math.min(1, t + e); g.quad(P(lo, A, B), P(up, A, B), P(up, D, C), P(lo, D, C)); } }); }
/** The tower at Bay Street. */
function tower(g: Geo, hi: boolean): void {
  const ring: V2[] = [[-34.8, -29.5], [-43.4, -21], [-43.5, -8.1], [-35.1, 0.5], [-19.2, 0.7], [-13.1, -5.6], [-13.1, -20.7], [-21.9, -29.4]], top = 43.05, cx = -28.2, cz = -14.4;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % 8]!, f = Face.from(a[0], a[1], b[0], b[1]), y0 = i === 4 || i === 5 ? 31.8 : 0, slant = i % 2 === 0; if (i === 5) { g.use(PINK); plain(g, f, 30, top); bands(g, hi, f, 31.8, top); return; }
    const c = f.len / 2, rows = LINES.slice(0, -1).filter((l) => l >= y0).map((l) => [l + 0.72, l + 2.95] as const); if (y0 < 1) street(g, hi, f, LINES[0]!, [{ u0: c - 3.6, u1: c + 3.6, h: 4.5, kind: 'shop', n: 4 }], PINK, { frame: BLUE }); windows(g, hi, f, 0, Math.max(LINES[0]!, y0), f.len, top, PINK, slant || !hi ? grid([c], 3.6, rows) : grid([c - 2.1, c, c + 2.1], 1.3, rows), FILL);
    if (hi) for (const [v0, v1] of rows) for (const u of slant ? [1, 2.7, f.len - 2.7, f.len - 1] : [1, f.len - 1]) { g.use(GL.dark); plain(g, f, v0, v1, u - 0.42, u + 0.42, 0.02); } bands(g, hi, f, y0, top); if (hi) { g.use(BLUE); for (const u of [0.02, f.len - 0.32]) plain(g, f, Math.max(0, y0), top - 0.7, u, u + 0.3, 0.07); }
    if (slant && i !== 4) { const w = 3.6, h = 4.6, hole = arch(c - 1.35, top + 0.7, c + 1.35, top + 1.1, 1.35, hi ? 8 : 3); g.use(DARK); sheet(g, f, [[c - w, top], [c + w, top], [c, top + h]], hi ? [hole] : [], 0.05); if (hi) reveal(g, f.sub(0, f.len, 0, 0.05), hole, 0, -0.2); g.use(BLUE); sheet(g, f, hole, [], hi ? -0.15 : 0.08); g.use(ROOF); const B = (u: number, v: number, d: number): V3 => f.p(u, v, d); g.quad(B(c - w - 0.2, top, 0.12), B(c, top + h + 0.25, 0.12), B(c, top + h + 0.25, -8.4), B(c - w - 0.2, top, -0.5)); g.quad(B(c, top + h + 0.25, 0.12), B(c + w + 0.2, top, 0.12), B(c + w + 0.2, top, -0.5), B(c, top + h + 0.25, -8.4)); }
  });
  const flat = ring.map((p): V2 => [cx + (p[0] - cx) * 1.03, cz + (p[1] - cz) * 1.03]); hips(g, hi, flat, top, (p) => [cx + (p[0] - cx) * 0.18, 50.6, cz + (p[1] - cz) * 0.18]); g.use(ROOF).cap(ring.flatMap((p) => [cx + (p[0] - cx) * 0.18, cz + (p[1] - cz) * 0.18]), 50.6); g.use(DARK); g.cap(flat.flat(), top - 0.02, false);
  g.use(SEAM); const foot: V3[] = [[cx - 7, 47.6, cz - 6], [cx + 7, 47.6, cz - 6], [cx, 47.4, cz + 8]], tip: V3 = [cx, 55, cz]; for (const p of foot) beam(g, p, tip, 0.32, 0.32); if (hi) for (let i = 0; i < 3; i++) { const a = foot[i]!, b = foot[(i + 1) % 3]!, m = (p: V3): V3 => [(p[0] + tip[0]) / 2, (p[1] + tip[1]) / 2, (p[2] + tip[2]) / 2]; beam(g, m(a), m(b), 0.2, 0.2); } g.use(L.panelWhite); g.cylinder([cx, 54.5, cz], [cx, 64, cz], 0.14, 0.07, hi ? 6 : 3, 'top'); if (hi) flag(g, [cx, 61.6, cz], [1, 0], 2.1, 'canada');
}
/** Eight-sided drum with the blue dome, the skylight below it, the rounded stair of glass blocks at the back. */
function crown(g: Geo, hi: boolean): void {
  const cx = 0.45, cz = -6.4, r = 8.1, oct = Array.from({ length: 8 }, (_, i): V2 => { const a = (-(i + 0.5) / 8) * Math.PI * 2; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }); oct.forEach((a, i) => { const b = oct[(i + 1) % 8]!, f = Face.from(a[0], a[1], b[0], b[1]); g.use(PINK); plain(g, f, 39.3, 43.6); bands(g, hi, f, 39.3, 43.6); if (hi && i % 2) blocks(g, hi, f, 0.9, f.len - 0.9, 40.1, 42.6); }); g.use(DARK).cap(oct.flat(), 43.6);
  const p = Array.from({ length: hi ? 7 : 4 }, (_, i): V2 => { const a = (i / (hi ? 6 : 3)) * (Math.PI / 2); return [Math.max(0.01, Math.cos(a) * 6.7), 43.6 + Math.sin(a) * 6.2]; }); g.use(ROOF); g.lathe(cx, cz, p, hi ? 24 : 10); if (hi) { g.use(SEAM); for (let s = 0; s < 24; s++) for (let i = 0; i < 5; i++) { const t = (s / 24) * Math.PI * 2, c = Math.cos(t), d = Math.sin(t), Q = (q: V2, w: number): V3 => [cx + c * (q[0] + 0.05) - d * w, q[1] + 0.05, cz + d * (q[0] + 0.05) + c * w]; g.quad(Q(p[i]!, 0.05), Q(p[i]!, -0.05), Q(p[i + 1]!, -0.05), Q(p[i + 1]!, 0.05)); } }
  const tip: V3 = [14.05, 30.4, 7.45], a: V3 = [14.05, 24.8, 16.1], b: V3 = [22.7, 24.8, 16.1], c: V3 = [22.7, 24.8, 7.45]; g.use(SKY); g.face3(tip, a, b); g.face3(tip, b, c); g.use(PINK); slab(g, Face.from(14, 16.1, 22.7, 16.1), 0, 24.3, 8.7, 24.85, -0.3, 0); slab(g, Face.from(22.7, 16.1, 22.7, 7.4), 0, 24.3, 8.7, 24.85, -0.3, 0); if (hi) { g.use(BLUE); for (const [p0, q] of [[a, b], [b, c]] as const) for (let i = 0; i <= 5; i++) beam(g, [p0[0] + ((q[0] - p0[0]) * i) / 5, 24.85, p0[2] + ((q[2] - p0[2]) * i) / 5], [tip[0] + 0.05, tip[1] + 0.05, tip[2] + 0.05], 0.09, 0.09); }
  const n = hi ? 9 : 3, round = (x: number, z: number, q: number, y0: number, y1: number, from: number, to: number): void => { const P = Array.from({ length: n + 1 }, (_, i): V2 => { const t = from + ((to - from) * i) / n; return [x + Math.cos(t) * q, z + Math.sin(t) * q]; }); P.slice(1).forEach((e, i) => { const f = Face.from(P[i]![0], P[i]![1], e[0], e[1]), at = [y0, ...(hi ? LINES.filter((l) => l > y0 + 1 && l < y1 - 1) : []), y1]; g.use(DARK); if (!hi) plain(g, f, y0, y1); at.forEach((v, k) => { const w = at[k + 1]; if (w === undefined) return; if (hi) { g.use(DARK); plain(g, f, v, v + 0.7); plain(g, f, w - 0.45, w); } blocks(g, hi, f, 0, f.len, v + 0.7, w - 0.45, hi ? 0 : 0.05); }); }); g.use(DECK).cap(P.flat(), y1); };
  round(-8.6, -20, 3.7, 0, 35.55, 0, -Math.PI); round(-4, -24.6, 4.3, 0, 5.55, -Math.PI / 2, -Math.PI * 1.5);
}
/** Granite screen along College Street, two storeys high, and the pavilion with the pyramid at its end. */
function screen(g: Geo, hi: boolean): void {
  const top = 9.1, T = 0.95, side = (f: Face, n: number, corner = false, lettered = false): void => {
    const p = f.len / n, holes: V2[][] = []; for (let i = 0; i < n; i++) { const a = i * p; holes.push(rect(a + 0.6, 0, a + p - 0.6, 4.1)); if (!lettered) { holes.push(rect(a + 0.95, 5.2, a + 1.85, 7.9), rect(a + p / 2 - 1.55, 5.2, a + p / 2 + 1.55, 7.9), rect(a + p - 1.85, 5.2, a + p - 0.95, 7.9)); } else holes.push(rect(a + 1.05, 5.2, a + 1.8, 7.9), rect(a + p - 1.8, 5.2, a + p - 1.05, 7.9)); }
    // openings down to the pavement run through the wall's lower edge, so the wall is drawn above them and as posts between them
    const upper = holes.filter((h) => h[0]![1] > 1), b = f.sub(0, f.len, 0, -T).back(); for (const [q, flip] of [[f, false], [b, true]] as const) { g.use(PINK); sheet(g, q, rect(0, 4.1, f.len, top), upper.map((h) => (flip ? rect(f.len - h[1]![0], h[0]![1], f.len - h[0]![0], h[2]![1]) : h))); g.use(DARK); for (const [v0, v1] of [[4.1, 5], [8.1, top]] as const) plain(g, q, v0, v1, 0, f.len, 0.02); if (hi) { g.use(PALE); for (const v of [4.5, 8.5]) plain(g, q, v, v + 0.16, 0, f.len, 0.04); } }
    g.use(DARK); if (hi) for (const h of upper) reveal(g, f, h, 0, -T); for (let i = 0; i <= n; i++) { const u0 = Math.max(0, i * p - 0.6), u1 = Math.min(f.len, i * p + 0.6); slab(g, f, u0, 0, u1, 4.1, -T, 0, 'tb'); g.quad(f.p(u1, 0, -T), f.p(u0, 0, -T), f.p(u0, 4.1, -T), f.p(u1, 4.1, -T)); } g.quad(f.p(0, 4.1, -T), f.p(f.len, 4.1, -T), f.p(f.len, 4.1, 0), f.p(0, 4.1, 0)); g.quad(f.p(0, top, 0), f.p(f.len, top, 0), f.p(f.len, top, -T), f.p(0, top, -T)); if (corner) return; g.quad(f.p(0, 4.1, -T), f.p(0, 4.1, 0), f.p(0, top, 0), f.p(0, top, -T)); g.quad(f.p(f.len, 4.1, 0), f.p(f.len, 4.1, -T), f.p(f.len, top, -T), f.p(f.len, top, 0));
  };
  side(Face.from(14, 34.4, 41, 34.4), 3); const x0 = 41, x1 = 49.6, z0 = 25.8, z1 = 34.6; Face.ring(ringRect(x0, z0, x1, z1)).forEach((f, i) => side(f, 1, true, i > 0 && i < 3)); hips(g, hi, [[x0 - 0.2, z0 - 0.2], [x0 - 0.2, z1 + 0.2], [x1 + 0.2, z1 + 0.2], [x1 + 0.2, z0 - 0.2]], top, () => [(x0 + x1) / 2, 14.2, (z0 + z1) / 2], 0.72); g.use(DARK); g.cap(ringRect(x0, z0, x1, z1), 8.4, false);
  if (hi) { const f = Face.from(x0, z1, x1, z1), c = f.len / 2; g.use(BLUE); for (const [t, v] of [['METROPOLITAN TORONTO', 7.2], ['POLICE', 6.45], ['HEADQUARTERS', 5.8]] as const) text(g, f, t, c, v, 0.38, { center: true, d: 0.03, weight: 0.17, sx: t.length > 15 ? 0.76 : 1 }); text(g, Face.from(5, 34.4, 14, 34.4), 'POLICE MUSEUM', 4.5, 4.75, 0.34, { center: true, d: 0.09, weight: 0.16, face: L.letterWhite }); }
}
function model(hi: boolean): Geo {
  const g = new Geo(); terraces(g, hi); slant(g, hi); tower(g, hi); crown(g, hi); screen(g, hi);
  for (const [x0, z0, x1, z1] of [[-28.5, 0.6, -13, 5.3], [-17.6, 5.3, -13, 9.3]] as const) { const r = ringRect(x0, z0, x1, z1); g.use(PINK); for (const [i, f] of Face.ring(r).entries()) if (i !== 2 && i !== 3) plain(g, f, 0, 31.8); g.use(DECK).cap(r, 31.8); } return clean(g);
}

const at = (r: number[]): number[] => shift(r, OX, OZ), cool: V3 = [0.94, 0.97, 1], post = (x: number, z: number, h = 0.62): number[] => at(ringRect(x - h, z - h, x + h, z + h));
const F0: V2 = [14, 34.4], F1: V2 = [41, 7.4], q = Math.SQRT1_2, slantAt = (u: number, d: number): V2 => [F0[0] + u * q + d * q, F0[1] - u * q + d * q];
const lamps: PropLight[] = [{ pos: [27.5, 3.8, 16], color: cool, intensity: 14, range: 15 }, { pos: [45.3, 3.6, 30.2], color: cool, intensity: 8, range: 9 }, { pos: [9.5, 4, 36], color: cool, intensity: 8, range: 9 }];
export const policeHeadquarters: LandmarkDef = {
  id: 'police-headquarters', name: 'Toronto Police Headquarters', blurb: 'Built in 1988 as a hill of pink granite and glass blocks that steps back from College Street floor by floor. On the ground floor is the police museum, with old uniforms, a jail cell and a patrol car to look at.',
  x: OX, z: OZ, yaw: 0, clear: [at([-44, -30, -12, -30, 41.4, -29.6, 41.4, 35, 0, 35, -12.4, 34.8, -12.4, 1.5, -36, 1.2, -44, -7])], view: lookFrom(178, -1572, 150, -1600),
  build(): LandmarkBuild {
    const back = [slantAt(4, -5), slantAt(12.5, -5), slantAt(15, -2.3), slantAt(20, -2.3), slantAt(22.5, -5), slantAt(34, -5)].flat();
    return { geo: model(true), far: model(false), lights: lamps, solid: [at([-34.8, -29.5, -43.4, -21, -43.5, -8.1, -35.1, 0.5, -28.5, 0.7, -28.5, 5.3, -17.6, 5.3, -17.6, 9.3, -13, 9.3, -13, 34.4, 14, 34.4, 14, 27.5, ...back, 41, 0.4, 41, -29, -4, -29, -8.3, -24.6, -12.3, -21, -21.9, -29.4]), ...[14.6, 23, 32, 40.4].map((x) => post(x, 33.9)), ...([[41.6, 26.3], [49, 26.3], [49, 34], [41.6, 34]] as const).map(([x, z]) => post(x, z)), ...[19.1, 37].map((u) => post(...slantAt(u, -0.6), 0.75))] };
  },
};
