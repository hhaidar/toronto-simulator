/**
 * Allan Gardens Conservatory: the Palm House of 1910 (Robert McCallum, city architect) with its ribbed glass dome, lantern and two stone pavilions towards Jarvis Street and
 * the lawns to the east, long glasshouses on both sides and wings to the west, the brick boiler house with its tapering chimney behind. The glass cannot be looked through:
 * the kit's pale structural glazing, lit from inside in the evening.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { grid, PAVE, windows } from './carlton-walls.ts';
import { plain } from './campus-modern.ts';
import { dentils } from './classic.ts';
import { beam, clean, doors, Face, lookFrom, rect, ringRect, reveal, sheet, shift, slab, sweep, text } from './kit.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = 942, OZ = -1427.5;
const STONE = defineMaterial('lm.ag.stone', { color: [0.6, 0.54, 0.44], rough: 0.88, tex: 'limestone' }), WHITE = defineMaterial('lm.ag.white', { color: [0.82, 0.83, 0.81], rough: 0.55 }), BRICK = defineMaterial('lm.ag.brick', { color: [0.36, 0.245, 0.19], rough: 0.9, tex: 'brick_red' }), DECK = defineMaterial('lm.ag.deck', { color: [0.3, 0.3, 0.3], rough: 0.95, tex: 'roof_gravel' }), PANE = defineMaterial('lm.ag.pane', { color: [0.42, 0.5, 0.5], rough: 0.16, metal: 0.15, noSnow: true, emissive: [1, 0.88, 0.68], emit: 0.35, channel: Emit.Interior });
const TAU = Math.PI * 2;

/** Dome: centre, number of sides of the drum, its radius, top of its cornice. */
const CX = 16.9, CZ = 2.4, R = 8.75, EAVE = 5.55;
const round = (r: number, y: number, i: number, n: number): V3 => { const t = ((i + 0.5) / n) * TAU; return [CX + Math.cos(t) * r, y, CZ + Math.sin(t) * r]; };
const ringOf = (r: number, n = 16): number[] => Array.from({ length: n }, (_, i) => { const p = round(r, 0, -i, n); return [p[0], p[2]]; }).flat();
/** White bars of a glazed wall: uprights, a transom, crosses in the panels above it. */
function glazed(g: Geo, hi: boolean, f: Face, v0: number, v1: number, n: number, o: { transom?: number; cross?: boolean } = {}): void {
  g.use(GL.clear); plain(g, f, v0, v1, 0, f.len, hi ? -0.08 : 0); g.use(WHITE); if (!hi) { if (o.transom) plain(g, f, o.transom - 0.1, o.transom + 0.1, 0, f.len, 0.05); return; } const w = f.len / n, t = o.transom; for (let i = 0; i <= n; i++) slab(g, f, Math.max(0, i * w - 0.06), v0, Math.min(f.len, i * w + 0.06), v1, -0.08, 0.05, 'tb'); if (!t) return; slab(g, f, 0, t - 0.08, f.len, t + 0.08, -0.08, 0.07, 'lr');
  if (o.cross) for (let i = 0; i < n; i++) { const a = i * w + 0.06, b = (i + 1) * w - 0.06, e = 0.035; for (const [p, q] of [[t + 0.08, v1], [v1, t + 0.08]] as const) g.quad(f.p(a, p - e, -0.02), f.p(b, q - e, -0.02), f.p(b, q + e, -0.02), f.p(a, p + e, -0.02)); }
}
/** Ribbed glass dome over a circle. */
function dome(g: Geo, hi: boolean, r: number, y: number, h: number, ribs: number, rings: readonly number[], n = 7): void {
  const k = hi ? n : n > 4 ? 3 : 2, P = (i: number): V2 => { const t = ((i / k) * Math.PI) / 2; return [Math.max(0.01, Math.cos(t) * r), y + Math.sin(t) * h]; }, p = Array.from({ length: k + 1 }, (_, i) => P(i)); g.use(PANE); g.lathe(CX, CZ, p, hi ? ribs : n > 4 ? 12 : 6); g.use(WHITE); const m = hi ? ribs : n > 4 ? 8 : 0;
  for (let s = 0; s < m; s++) for (let i = 0; i < k - (hi ? 1 : 0); i++) { const e = hi ? 0.05 : 0.09, t = (s / m) * TAU, c = Math.cos(t), d = Math.sin(t), Q = (q: V2, w: number): V3 => [CX + c * (q[0] + 0.05) - d * w, q[1] + 0.04, CZ + d * (q[0] + 0.05) + c * w]; g.quad(Q(p[i]!, e), Q(p[i]!, -e), Q(p[i + 1]!, -e), Q(p[i + 1]!, e)); }
  if (hi) for (const a of rings) { const t = (a * Math.PI) / 2, q = (o: number): V2 => [Math.cos(t + o) * r + 0.06, y + Math.sin(t + o) * h + 0.05]; g.lathe(CX, CZ, [q(-0.012), q(0.012)], ribs); }
}
function palmHouse(g: Geo, hi: boolean): void {
  const sides = hi ? 16 : 8, wall = Face.ring(ringOf(R, sides)); for (const f of wall) { g.use(STONE); if (hi) slab(g, f, 0, 0, f.len, 0.75, -0.1, 0.12, 'lrb'); else plain(g, f, 0, 0.75); glazed(g, hi, f, 0.75, EAVE - 0.6, 3, { transom: 3.55, cross: true }); }
  g.use(WHITE); sweep(g, ringOf(R, sides), true, hi ? [[0, -0.65], [0.14, -0.6], [0.14, -0.3], [0.4, -0.12], [0.44, 0.06], [-0.5, 0.16]] : [[0, -0.65], [0.44, 0.06], [-0.5, 0.16]], EAVE, false); dome(g, hi, 8.35, EAVE + 0.12, 5.7, 32, [0.3, 0.62]);
  // lantern
  const y = 11, r = 2.65, k = hi ? 12 : 6; g.use(WHITE); if (hi) sweep(g, ringOf(r, 12), true, [[0.1, -0.75], [0.22, -0.4], [0.22, 0], [0, 0.04]], y, false); for (const f of Face.ring(ringOf(r, k))) glazed(g, hi, f, y, y + 1.4, 1, hi ? { transom: y + 0.02, cross: true } : {}); g.use(WHITE); sweep(g, ringOf(r, k), true, hi ? [[0, -0.12], [0.3, 0], [0.3, 0.14], [-0.3, 0.2]] : [[0.1, -0.1], [0.2, 0.14]], y + 1.45, false); dome(g, hi, 2.5, y + 1.6, 1.75, 12, [], 4); g.use(WHITE); g.lathe(CX, CZ, [[0.34, y + 3.25], [0.4, y + 3.45], [0.12, y + 3.6], [0.22, y + 3.95], [0.02, y + 4.75]], hi ? 8 : 4);
}
/** Square stone pavilion with three broad windows and a small glass cupola. */
function pavilion(g: Geo, hi: boolean, z0: number, z1: number): void {
  const x0 = 26.2, x1 = 32.2, H = 5, ring = ringRect(x0, z0, x1, z1), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const f of Face.ring(ring)) {
    const c = f.len / 2, w = f.len / 2 - 0.62, loop: V2[] = rect(c - w, 0.6, c + w, 3.9); if (!hi) { g.use(STONE); plain(g, f, 0, H); g.use(GL.clear); plain(g, f, 0.6, 3.9, c - w, c + w, 0.06); continue; }
    g.use(STONE); sheet(g, f, rect(0, 0, f.len, H), [loop]); reveal(g, f, loop, 0, -0.25); g.use(GL.clear); plain(g, f, 0.6, 3.9, c - w, c + w, -0.25); const q = f.sub(0, f.len, 0, -0.25); g.use(WHITE); for (const u of [c - w, c - 0.8, c + 0.72, c + w - 0.08]) slab(g, q, u, 0.6, u + 0.08, 3.9, 0, 0.1, 'tb'); for (const v of [0.6, 2.75, 3.8]) slab(g, q, c - w, v, c + w, v + 0.1, 0, 0.12, 'lr');
    for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI, e = ((i + 1) / 6) * Math.PI, P = (a: number, k: number): V3 => q.p(c - Math.cos(a) * k * 0.72, 2.85 + Math.sin(a) * k * 0.9, 0.05); g.quad(P(t, 0.9), P(e, 0.9), P(e, 1), P(t, 1)); }
    g.use(STONE); for (const u of [0, f.len - 0.55]) { slab(g, f, u, 0, u + 0.55, 0.55, 0, 0.14, 'b'); slab(g, f, u, 0.55, u + 0.55, 4.05, 0, 0.09, 'b'); slab(g, f, u - 0.05, 3.85, u + 0.6, 4.05, 0.05, 0.15); }
  }
  g.use(STONE); sweep(g, ring, true, hi ? [[0, -0.95], [0.1, -0.9], [0.1, -0.45], [0.42, -0.2], [0.42, 0], [-0.4, 0.1]] : [[0, -0.95], [0.42, -0.15], [0.42, 0], [-0.4, 0.1]], H, false); g.use(DECK).cap(ringRect(x0 + 0.35, z0 + 0.35, x1 - 0.35, z1 - 0.35), H + 0.09);
  const r = 1.55, k = hi ? 5 : 2, n = hi ? 12 : 6, p = Array.from({ length: k + 1 }, (_, i): V2 => { const t = ((i / k) * Math.PI) / 2; return [Math.max(0.01, Math.cos(t) * r), H + 0.4 + Math.sin(t) * 1.25]; }); g.use(WHITE); g.lathe(cx, cz, [[r + 0.12, H], [r + 0.12, H + 0.38], [r - 0.1, H + 0.42]], n); g.use(PANE); g.lathe(cx, cz, p, n); g.use(WHITE); g.lathe(cx, cz, [[0.16, H + 1.62], [0.2, H + 1.8], [0.01, H + 2.3]], hi ? 6 : 3);
  if (hi) for (let s = 0; s < 12; s++) for (let i = 0; i < k - 1; i++) { const t = (s / 12) * TAU, c = Math.cos(t), d = Math.sin(t), Q = (q: V2, w: number): V3 => [cx + c * (q[0] + 0.03) - d * w, q[1] + 0.03, cz + d * (q[0] + 0.03) + c * w]; g.quad(Q(p[i]!, 0.03), Q(p[i]!, -0.03), Q(p[i + 1]!, -0.03), Q(p[i + 1]!, 0.03)); }
}
/** Glasshouse over a rectangle: low brick wall, glazed sides, gable roof with a ridge vent. The ridge runs along the longer side; open ends stand against another building. */
function glasshouse(g: Geo, hi: boolean, x0: number, z0: number, x1: number, z1: number, eave: number, ridge: number, shut: readonly ('w' | 's' | 'e' | 'n')[] = []): void {
  const long = z1 - z0 > x1 - x0, F = Face.ring(ringRect(x0, z0, x1, z1)); F.forEach((f, i) => {
    const way = (['w', 's', 'e', 'n'] as const)[i]!, end = long ? i % 2 === 1 : i % 2 === 0; if (shut.includes(way)) return; g.use(BRICK); plain(g, f, 0, 0.7); glazed(g, hi, f, 0.7, eave, Math.max(2, Math.round(f.len / 1.6)), hi ? { transom: eave - 0.75 } : {}); g.use(WHITE); if (hi) slab(g, f, 0, 0.7, f.len, 0.82, -0.05, 0.08, 'lr'); if (!hi) plain(g, f, eave - 0.1, eave + 0.08, 0, f.len, 0.06); else slab(g, f, 0, eave - 0.1, f.len, eave + 0.08, -0.08, 0.12, 'lr');
    if (!end) return; const c = f.len / 2; g.use(GL.clear); g.face3(f.p(0, eave, -0.05), f.p(f.len, eave, -0.05), f.p(c, ridge, -0.05)); g.use(WHITE); if (!hi) return; beam(g, f.p(0, eave, 0), f.p(c, ridge, 0), 0.14, 0.14); beam(g, f.p(c, ridge, 0), f.p(f.len, eave, 0), 0.14, 0.14); for (let k = 1; k < 6; k++) { const u = (f.len * k) / 6, h = ridge - (Math.abs(u - c) / c) * (ridge - eave); slab(g, f, u - 0.035, eave, u + 0.035, h, -0.05, 0.03, 'tb'); }
  });
  const m = long ? (x0 + x1) / 2 : (z0 + z1) / 2, L = long ? z1 - z0 : x1 - x0, at = (s: number, a: number, k: number): V3 => { const half = (long ? x1 - x0 : z1 - z0) / 2, o = m + s * half * (1 - k) * 1.015, y = eave + (ridge - eave) * k; return long ? [o, y, z0 + a] : [x0 + a, y, o]; };
  for (const s of [-1, 1]) { const quad = (a: number, b: number, k0: number, k1: number, e: number): void => { const p = [at(s, a, k0), at(s, b, k0), at(s, b, k1), at(s, a, k1)].map((q): V3 => [q[0], q[1] + e, q[2]]); if ((s > 0) === long) g.quad(p[1]!, p[0]!, p[3]!, p[2]!); else g.quad(p[0]!, p[1]!, p[2]!, p[3]!); }; g.use(PANE); quad(0, L, 0, 1, 0); g.use(WHITE); const n = Math.round(L / (hi ? 1.25 : 12)); for (let i = 0; i <= n; i++) { const a = Math.min(L - 0.06, (i * L) / n); quad(a, a + (hi ? 0.07 : 0.16), 0, 0.98, 0.04); } if (hi) quad(0, L, 0.48, 0.505, 0.05); }
  g.use(WHITE); const a = at(0, 0, 1), b = at(0, L, 1); beam(g, [a[0], a[1] + 0.12, a[2]], [b[0], b[1] + 0.12, b[2]], 0.6, 0.3, [0, 1, 0], true);
}
function front(g: Geo, hi: boolean): void {
  // wall between the pavilions with the doorway; the year stands over it
  const f = Face.from(28, 7.5, 28, -2.5), c = f.len / 2, H = 4.6; const rows = grid([1.2, 3.1, f.len - 3.1, f.len - 1.2], 1.3, [[0.8, 3.6]]); windows(g, hi, f, 0, 0, c - 1.9, H, STONE, rows.filter((h) => h[2] < c), { frame: WHITE, glass: GL.clear, depth: 0.22, nv: 2 }); windows(g, hi, f, c + 1.9, 0, f.len, H, STONE, rows.filter((h) => h[0] > c), { frame: WHITE, glass: GL.clear, depth: 0.22, nv: 2 });
  const q = f.sub(c - 1.9, c + 1.9, 0, 0.45), m = q.len / 2; g.use(STONE); slab(g, q, 0, 0, 0.75, 3.55, -0.5, 0, 'tb'); slab(g, q, q.len - 0.75, 0, q.len, 3.55, -0.5, 0, 'tb'); slab(g, q, 0, 3.55, q.len, H, -0.5, 0, 'b'); if (hi) g.quad(q.p(0.75, 3.55, -0.5), q.p(q.len - 0.75, 3.55, -0.5), q.p(q.len - 0.75, 3.55, 0), q.p(0.75, 3.55, 0)); slab(g, q, -0.15, H, q.len + 0.15, H + 0.3, -0.6, 0.25); slab(g, q, m - 1.1, H + 0.3, m + 1.1, H + 1.05, -0.5, 0.1); slab(g, q, m - 1.25, H + 1.05, m + 1.25, H + 1.2, -0.55, 0.2);
  if (hi) { g.use(M.concreteDark); text(g, q, '1909', m, H + 0.48, 0.38, { center: true, d: 0.115 }); dentils(g, q, 0.05, q.len - 0.05, H - 0.2, 0.17, 0.12, 0.4); doors(g, q.sub(0, q.len, PAVE), 0.75, q.len - 0.75, 3.55 - PAVE, 2, { frame: WHITE, glass: GL.lobby, pull: L.brass, d: -0.42, transom: 0.95, panel: 0.7, rail: 0.14, lite: true }); g.use(WHITE); beam(g, q.p(0.8, 2.72, -0.36), q.p(q.len - 0.8, 3.5, -0.36), 0.05, 0.03); beam(g, q.p(0.8, 3.5, -0.36), q.p(q.len - 0.8, 2.72, -0.36), 0.05, 0.03); } else { g.use(GL.lobby); plain(g, q, PAVE, 3.55, 0.75, q.len - 0.75, -0.4); }
  g.use(STONE); sweep(g, [28, 7.5, 28, 7.5 - c + 1.9], false, [[0, -0.4], [0.2, -0.2], [0.2, 0], [-0.5, 0.05]], H, true); sweep(g, [28, 7.5 - c - 1.9, 28, -2.5], false, [[0, -0.4], [0.2, -0.2], [0.2, 0], [-0.5, 0.05]], H, true); g.use(DECK); g.cap(ringRect(24.2, -2.5, 27.9, 7.5), H - 0.02);
}
function boilers(g: Geo, hi: boolean): void {
  const x0 = -14, x1 = 8.1, z0 = -3.6, z1 = 8.7, ring = ringRect(x0, z0, x1, z1), H = 4.9; for (const [i, f] of Face.ring(ring).entries()) windows(g, hi, f, 0, 0, f.len, H, BRICK, i === 1 ? grid([4, 8, 12, 16], 1.5, [[1.2, 3.4]]) : i === 0 ? grid([3, 6.2], 1.4, [[1.2, 3.4]]) : [], { frame: WHITE, depth: 0.2, nu: 2, nv: 3, sill: 0.12, stone: STONE }); g.use(STONE); sweep(g, ring, true, [[0, -0.2], [0.08, -0.2], [0.08, 0.06], [-0.3, 0.06], [-0.3, -0.4]], H, false); g.use(DECK).cap(ring, H - 0.35);
  if (hi) { const w = Face.ring(ring)[1]!; g.use(L.frameGreen); slab(g, w, 19, PAVE, 20.6, 2.5, 0, 0.05); }
  const cx = -9.4, cz = 2.4, P = (h: number, y: number): V3[] => [[cx - h, y, cz + h], [cx + h, y, cz + h], [cx + h, y, cz - h], [cx - h, y, cz - h]]; g.use(BRICK); const stack = [[1.15, 4], [0.92, 12.9], [1.08, 13.2], [1.12, 14], [0.95, 14.2], [0.95, 14.8]] as const; for (let i = 0; i + 1 < stack.length; i++) { const a = P(stack[i]![0], stack[i]![1]), b = P(stack[i + 1]![0], stack[i + 1]![1]); for (let k = 0; k < 4; k++) g.quad(a[k]!, a[(k + 1) % 4]!, b[(k + 1) % 4]!, b[k]!); } g.use(M.concreteDark); const t = P(0.95, 14.8); g.quad(t[0]!, t[1]!, t[2]!, t[3]!);
}
function model(hi: boolean): Geo {
  const g = new Geo(); palmHouse(g, hi); front(g, hi); pavilion(g, hi, -6.35, -2.5); pavilion(g, hi, 7.5, 11.6);
  // north side: the house next to the dome, the long one to the west, the small one at its end; south side: the same the other way round
  glasshouse(g, hi, 12.6, -40.4, 23.3, -4.4, 3.1, 6.4, ['s']); glasshouse(g, hi, -23.8, -39.2, 12.5, -32.4, 2.7, 5, ['e']); glasshouse(g, hi, -52.8, -47.8, -19.9, -39.3, 2.7, 5.2);
  glasshouse(g, hi, 13, 9.2, 23.5, 45.3, 3.1, 6.4, ['n']); glasshouse(g, hi, -9.5, 29.8, 12.9, 45.3, 2.9, 6.2, ['e']); glasshouse(g, hi, -16.6, 41.4, -9.6, 56.5, 2.6, 4.7); boilers(g, hi); return clean(g);
}

const at = (r: number[]): number[] => shift(r, OX, OZ), warm: V3 = [1, 0.86, 0.62], lamps: PropLight[] = [{ pos: [30, 3, 2.5], color: warm, intensity: 9, range: 10 }, { pos: [16.9, 13.5, -7.6], color: warm, intensity: 8, range: 12 }];
export const allanGardens: LandmarkDef = {
  id: 'allan-gardens', name: 'Allan Gardens Conservatory', blurb: 'George William Allan gave the ground for a garden in 1858. The Palm House with its glass dome opened in 1910 after the pavilion before it had burned down; six greenhouses keep palms, orchids and cacti warm all winter, and nobody has to pay to walk in.',
  x: OX, z: OZ, yaw: 0, clear: [at([-53.4, -48.6, -19.4, -48.6, -19.4, -41, 33, -41, 33, 46.2, -6, 46.2, -6, 57, -17.2, 57, -17.2, 40.8, -10, 40.8, -10, 9.4, -15, 9.4, -15, -4.4, -10, -4.4, -10, -31.8, -20, -31.8, -20, -38.6, -53.4, -38.6])], view: lookFrom(1003, -1412, 960, -1426),
  build(): LandmarkBuild { return { geo: model(true), far: model(false), solid: [at([12.6, -40.4, 23.4, -40.4, 23.4, -6.4, 32.3, -6.4, 32.3, -2.4, 28.4, -2.4, 28.4, 7.4, 32.3, 7.4, 32.3, 11.6, 23.5, 11.8, 23.5, 45.3, -9.5, 45.3, -9.6, 56.5, -16.6, 56.5, -16.6, 41.4, -9.5, 41.4, -9.5, 29.8, 12.9, 29.8, 12.9, 8.8, -14, 8.8, -14, -3.6, 12.6, -3.6, 12.6, -32.4, -23.8, -32.4, -23.8, -39.3, -52.8, -39.3, -52.8, -47.8, -19.9, -47.8, -19.9, -39.2, 12.6, -39.2])], lights: lamps }; },
};
