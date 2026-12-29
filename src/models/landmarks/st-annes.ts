/**
 * St. Anne's Anglican Church, 270 Gladstone Avenue, 1907-08, by Ford Howland: a small Hagia Sophia of brown brick, painted inside by members of the Group of Seven. It burned on the morning of 9 June 2024.
 * This is how it stands at the end of 2026: the front with its two towers, the walls of the wings, of the north transept and of the apse, open to the sky, their inner faces wrapped in white membrane with red
 * tape, their tops under dark metal, openings boarded in grey, steel props beside the gap where the gable of the south transept was, and a plain hoarding across it. A smaller church is to be built between these
 * walls. Plan after OpenStreetMap, heights after the City's survey, the state after photographs of April and August 2026 (docs/credits/north-west.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { CH, facet, hood, knob, lancet, octa } from './church-kit.ts';
import { Face, beam, clean, lookFrom, rect, reveal, ringRect, sheet, slab, steps, text } from './kit.ts';
import { L } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = -3725, OZ = -1535, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax, az, bx, bz);
const BRICK = defineMaterial('lm.stanne.brick', { color: [0.5, 0.44, 0.35], rough: 0.92, tex: 'brick_buff' }), WRAP = defineMaterial('lm.stanne.membrane', { color: [0.83, 0.84, 0.84], rough: 0.6 }), TAPE = defineMaterial('lm.stanne.tape', { color: [0.62, 0.07, 0.06], rough: 0.5 }), HOARD = defineMaterial('lm.stanne.hoarding', { color: [0.64, 0.56, 0.43], rough: 0.85 }), GRAVEL = defineMaterial('lm.stanne.gravel', { color: [0.42, 0.4, 0.37], rough: 0.95, tex: 'roof_gravel' });
const RING = CH.dusk, PALE = CH.cement, STONE = CH.stone, METAL = CH.tin, STEEL = M.steelDark, BOARD = L.panelGrey;
/** Walls of wings and apse; the canopy over the doors; the front between the towers; brick, belfry and dome of the towers; thickness of a wall; floor behind the doors. */
const H = 7.5, CANOPY = 5.9, MID = 10.9, BR = 11.2, BELL = 13.5, DOME = 15, TH = 0.6, FLOOR = 1.6;
/** Front wall and its ends, the two towers (middle, half width). */
const FX = 19.3, FN = -4.2, FS = 4.8, TX = 18.35, TN = -5.75, TS = 6.35, TW = 1.55;

/** An opening of the ruin: round-arched (k = 0.5) or square, boarded up or open to the sky. */
interface Gap { c: number; w: number; v0: number; vs: number; k?: number; open?: boolean; /** closed with brick since it was built */ blind?: boolean; /** ring of bricks round its head */ ring?: number }
const loop = (q: Gap, hi: boolean): V2[] => lancet(q.c, q.w, q.v0, q.vs, q.k ?? 0.5, hi ? (q.w > 2.5 ? 7 : 4) : 2);
/** A wall that stands alone: brick outside, membrane inside, metal on its top, which may step or slope: points from left to right. */
function ruin(g: Geo, hi: boolean, f: Face, top: V2[], gaps: readonly Gap[] = [], o: { th?: number; ends?: string; inner?: boolean } = {}): void {
  const { th = TH, ends = '', inner = true } = o, n = f.len, all: V2[] = [[0, 0], [n, 0], ...[...top].reverse()], open = gaps.filter((q) => q.open), loops = gaps.map((q) => loop(q, hi)), b = f.back(-th), mir = (l: V2[]): V2[] => l.map(([u, v]): V2 => [n - u, v]).reverse();
  g.use(BRICK); sheet(g, f, all, hi ? loops : open.map((q) => loop(q, hi))); if (inner) { g.use(WRAP); sheet(g, b, mir(all), open.map((q) => mir(loop(q, hi)))); if (hi) { const m = Math.max(...top.map((p) => p[1])), lim = (v: number): V2 => { const us = top.filter((p) => p[1] >= v - 0.01).map((p) => p[0]); return us.length ? [Math.min(...us), Math.max(...us)] : [0, 0]; }; g.use(TAPE); for (let v = 1.5; v < m - 0.4; v += 1.5) { const [p, q] = lim(v); if (q - p > 1 && !open.some((e) => v > e.v0 && v < e.vs + e.w)) sheet(g, b, rect(n - q, v, n - p, v + 0.07), [], 0.02); } } }
  g.use(BRICK); const y0 = top[0]![1], y1 = top[top.length - 1]![1]; if (!ends.includes('l')) g.quad(f.p(0, 0, -th), f.p(0, 0, 0), f.p(0, y0, 0), f.p(0, y0, -th)); if (!ends.includes('r')) g.quad(f.p(n, 0, 0), f.p(n, 0, -th), f.p(n, y1, -th), f.p(n, y1, 0));
  g.use(METAL); for (let i = 0; i + 1 < top.length; i++) { const [p, q] = [top[i]!, top[i + 1]!], P = (e: V2, d: number, up: number): V3 => f.p(e[0], e[1] + up, d), z = 0.06, h = 0.1, d1 = -th - z; if (Math.abs(p[0] - q[0]) < 0.01) { g.quad(P(p, z, 0), P(p, d1, 0), P(q, d1, 0), P(q, z, 0)); continue; } g.quad(P(p, z, h), P(q, z, h), P(q, d1, h), P(p, d1, h)); if (hi) { g.quad(P(p, z, -h), P(q, z, -h), P(q, z, h), P(p, z, h)); g.quad(P(q, d1, -h), P(p, d1, -h), P(p, d1, h), P(q, d1, h)); } }
  gaps.forEach((q, i) => {
    const l = loops[i]!, D = q.open ? -th : -0.16; if (!hi) { if (!q.open && !q.blind) { g.use(BOARD); sheet(g, f, loop(q, false), [], 0.05); } return; } g.use(BRICK); reveal(g, f, l, 0, D);
    if (!q.open) { g.use(q.blind ? BRICK : BOARD); sheet(g, f, l, [], D); if (q.w > 1.4) { g.use(CH.soot); for (let u = q.c - q.w / 2 + 1.2; u < q.c + q.w / 2 - 0.1; u += 1.2) slab(g, f, u - 0.012, q.v0, u + 0.012, q.vs, D, D + 0.012, 'tblr'); } }
    g.use(RING); if (q.ring) hood(g, f, q.c, q.w, q.vs, q.k ?? 0.5, 0, q.ring, 0.06, 0, q.w > 2.5 ? 7 : 4); g.use(STONE); slab(g, f, q.c - q.w / 2 - 0.12, q.v0 - 0.18, q.c + q.w / 2 + 0.12, q.v0, 0, 0.1, '');
  });
}

function front(g: Geo, hi: boolean): void {
  const f = F(FX, FS, FX, FN), n = f.len, m = n / 2, arcade = [-2, -1, 0, 1, 2].map((i): Gap => ({ c: m + i * 1.62, w: 1.12, v0: 6.75, vs: 8.35, ring: 0.2, open: Math.abs(i) < 2, blind: Math.abs(i) === 2 }));
  ruin(g, hi, f, [[0, MID], [n, MID]], [...arcade, { c: m, w: 1.95, v0: FLOOR, vs: 3.75, ring: 0.5 }, { c: m - 2.85, w: 1.45, v0: FLOOR, vs: 3.75, ring: 0.42 }, { c: m + 2.85, w: 1.45, v0: FLOOR, vs: 3.75, ring: 0.42 }]);
  // canopy: a long low hip of dark metal, a wooden soffit, stone brackets
  const a = -1.5, b = n + 1.5, d = 1.95, y = CANOPY, q = (u: number, v: number, z: number): V3 => f.p(u, v, z); g.use(METAL); facet(g, null, q(a, y + 0.22, d), q(b, y + 0.22, d), q(b - 1.3, y + 0.82, 0), q(a + 1.3, y + 0.82, 0)); facet(g, null, q(a, y + 0.22, d), q(a + 1.3, y + 0.82, 0), q(a, y + 0.22, 0.02)); facet(g, null, q(b, y + 0.22, d), q(b, y + 0.22, 0.02), q(b - 1.3, y + 0.82, 0)); slab(g, f, a, y, b, y + 0.22, 0.02, d, 'tb'); g.use(CH.oak); g.quad(q(a, y, 0), q(b, y, 0), q(b, y, d), q(a, y, d));
  g.use(STONE); for (const u of [0.25, m - 1.62, m + 1.62, n - 0.25]) { slab(g, f, u - 0.2, y - 0.42, u + 0.2, y - 0.01, 0, 1.65, ''); if (hi) { slab(g, f, u - 0.17, y - 0.85, u + 0.17, y - 0.42, 0, 1.05, ''); slab(g, f, u - 0.14, y - 1.25, u + 0.14, y - 0.85, 0, 0.5, ''); } }
  if (hi) { // shafts beside the doors, little columns between the windows, the row of small blind arches, props across the open windows
    for (const u of [m - 3.8, m - 1.9, m - 1.3, m + 1.3, m + 1.9, m + 3.8]) { const p = f.p(u, 0, 0.16); g.use(STONE); g.cylinder([p[0], FLOOR + 0.25, p[2]], [p[0], 3.55, p[2]], 0.13, 0.12, 6, false); g.box(p[0], 3.66, p[2], 0.34, 0.24, 0.34); g.box(p[0], FLOOR + 0.13, p[2], 0.32, 0.26, 0.32, 'y'); }
    for (const i of [-1.5, -0.5, 0.5, 1.5]) { const p = f.p(m + i * 1.62, 0, 0.14); g.cylinder([p[0], 6.95, p[2]], [p[0], 8.1, p[2]], 0.12, 0.11, 6, false); g.box(p[0], 8.22, p[2], 0.34, 0.24, 0.32); g.box(p[0], 6.86, p[2], 0.32, 0.2, 0.3, 'y'); } slab(g, f, 0, 6.72 - 0.1, n, 6.72, 0, 0.14, 'b');
    g.use(CH.soot); for (let i = 0; i < 11; i++) sheet(g, f, lancet(0.6 + (i * (n - 1.2)) / 10, 0.44, 9.5, 10.1, 0.5, 3), [], 0.02); g.use(RING); for (let i = 0; i < 11; i++) hood(g, f, 0.6 + (i * (n - 1.2)) / 10, 0.44, 10.1, 0.5, 0.02, 0.12, 0.07, 0, 3); g.use(METAL); slab(g, f, 0, 9.36, n, 9.48, 0, 0.07, 'lr');
    g.use(STEEL); for (const v of [7.35, 8.5]) beam(g, f.p(0.1, v, -0.85), f.p(n - 0.1, v, -0.85), 0.22, 0.28); for (const u of [1.2, n - 1.2]) { beam(g, f.p(u, 0.2, -0.95), f.p(u, 9.6, -0.95), 0.24); beam(g, f.p(u, 8.4, -1), f.p(u, 0.3, -4.6), 0.2); }
  }
  // steps between low walls
  const c = -0.6, e = n + 0.6, D = 2.3, r = (FLOOR - 0.15) / 9; g.use(M.concrete); g.quad(q(c, FLOOR, D), q(e, FLOOR, D), q(e, FLOOR, -0.2), q(c, FLOOR, -0.2)); if (hi) steps(g, f, c, e, 0.15, 9, r, 0.31, D, false); else g.quad(q(c, 0.1, D + 2.8), q(e, 0.1, D + 2.8), q(e, FLOOR, D), q(c, FLOOR, D)); for (const u of [c - 0.42, e]) { g.use(BRICK); slab(g, f, u, 0, u + 0.42, FLOOR + 0.35, 0.3, D + 0.5, 'tb'); slab(g, f, u, 0, u + 0.42, 0.75, D + 0.5, D + 3, 'tb'); g.use(STONE); slab(g, f, u - 0.05, FLOOR + 0.35, u + 0.47, FLOOR + 0.5, 0.3, D + 0.56, ''); slab(g, f, u - 0.05, 0.75, u + 0.47, 0.9, D + 0.5, D + 3.06, ''); }
  for (const s of [-1, 1]) tower(g, hi, TX, s < 0 ? TN : TS);
}
/** Square brick tower, its shoulders cut to an octagon; white belfry with louvres, a small copper dome. */
function tower(g: Geo, hi: boolean, x: number, z: number): void {
  Face.ring(ringRect(x - TW, z - TW, x + TW, z + TW)).forEach((f, i) => {
    const c = f.len / 2, q: Gap = { c, w: 0.36, v0: 7.2, vs: 8.5, k: 0 }, l = lancet(q.c, 0.36, 7.2, 8.5, 0.5, hi ? 4 : 1); g.use(BRICK); sheet(g, f, rect(0, 0, f.len, BR - 0.9)); if (i === 0 && !hi) return; g.use(CH.dark); sheet(g, f, l, [], 0.055); if (hi) { g.use(RING); hood(g, f, c, 0.36, 8.5, 0.5, 0, 0.3, 0.07, 0, 4); g.use(STONE); slab(g, f, c - 0.36, 6.98, c + 0.36, 7.2, 0, 0.09); g.use(METAL); slab(g, f, -0.05, 9.5, f.len + 0.05, 9.66, 0, 0.06, 'lr'); g.use(RING); slab(g, f, 0, 0, f.len, 1.2, 0, 0.1, 'b'); }
  });
  const y0 = BR - 0.9, a = 1.32, low = octa(x, z, a, BR + 0.05), foot = octa(x, z, TW, y0), corner: V3[] = [[x + TW, y0, z - TW], [x - TW, y0, z - TW], [x - TW, y0, z + TW], [x + TW, y0, z + TW]], from: V3 = [x, y0 - 3, z]; g.use(BRICK); for (let i = 0; i < 8; i++) facet(g, from, foot[i]!, foot[(i + 1) % 8]!, low[(i + 1) % 8]!, low[i]!); for (let i = 0; i < 4; i++) facet(g, from, corner[i]!, foot[i * 2]!, foot[i * 2 + 1]!); if (hi) { g.use(PALE); for (let i = 0; i < 4; i++) for (const k of [i * 2, i * 2 + 1]) beam(g, foot[k]!, low[k]!, 0.16, 0.14, [0, 1, 0], false); }
  const b = octa(x, z, a, 0); for (let i = 0; i < 8; i++) { const p = b[i]!, q = b[(i + 1) % 8]!, f = F(p[0], p[2], q[0], q[2]), c = f.len / 2, w = 0.6, l = lancet(c, w, BR + 0.3, BR + 1.45, 0.5, hi ? 4 : 1); g.use(PALE); sheet(g, f, rect(0, BR, f.len, BELL), hi ? [l] : []); g.use(CH.dark); sheet(g, f, l, [], hi ? -0.14 : 0.05); if (!hi) continue; g.use(CH.iron); for (let k = 0; k < 5; k++) { const v = BR + 0.36 + k * 0.24; g.quad(f.p(c - w / 2, v, -0.01), f.p(c + w / 2, v, -0.01), f.p(c + w / 2, v + 0.17, -0.12), f.p(c - w / 2, v + 0.17, -0.12)); } g.use(PALE); slab(g, f, -0.03, BR, 0.14, BELL, 0, 0.09, 'tb'); slab(g, f, f.len - 0.14, BR, f.len + 0.03, BELL, 0, 0.09, 'tb'); slab(g, f, 0, BR, f.len, BR + 0.14, 0, 0.1, 'lr'); }
  const ring = (r: number, y: number): V3[] => octa(x, z, r, y); g.use(METAL); for (const [r0, y1, r1, y2] of [[a, BELL - 0.12, a + 0.34, BELL + 0.06], [a + 0.34, BELL + 0.06, a + 0.34, BELL + 0.2], [a + 0.34, BELL + 0.2, a - 0.02, BELL + 0.3]] as const) { const p = ring(r0, y1), q = ring(r1, y2); for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; g.quad(p[i]!, p[k]!, q[k]!, q[i]!); } }
  g.use(CH.copper); const m = hi ? 5 : 2; for (let j = 0; j < m; j++) { const at = (t: number): V3[] => ring(Math.max(0.03, Math.cos((t * Math.PI) / 2) * (a + 0.06)), BELL + 0.28 + Math.sin((t * Math.PI) / 2) * (DOME - BELL - 0.28)), p = at(j / m), q = at((j + 1) / m); for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; g.quad(p[i]!, p[k]!, q[k]!, q[i]!); } } if (hi) knob(g, x, z, DOME - 0.05, 0.7);
}

/** Wings beside the front: one big half-round window each, and a gabled stone porch. */
function wings(g: Geo, hi: boolean): void {
  for (const [f, u] of [[F(14.4, 15.75, 14.4, 7.9), 1.75], [F(14.9, -7.3, 14.9, -15.1), 6.05]] as const) {
    ruin(g, hi, f, [[0, H], [f.len, H]], [{ c: f.len / 2, w: 3.7, v0: 4, vs: 4.35, ring: 0.42 }]); const c = u, w = 3.1, d = 1.15, p = f.sub(0, f.len, 0, d), q: Gap = { c, w: 1.75, v0: 0.3, vs: 2.05, ring: 0.3 }; g.use(BRICK); sheet(g, p, [[c - w / 2, 0], [c + w / 2, 0], [c + w / 2, 2.75], [c, 3.75], [c - w / 2, 2.75]], hi ? [loop(q, true)] : []); g.use(BOARD); sheet(g, p, loop(q, hi), [], hi ? -0.18 : 0.05);
    if (hi) { g.use(BRICK); reveal(g, p, loop(q, true), 0, -0.18, true); g.use(RING); hood(g, p, c, 1.75, 2.05, 0.5, 0, 0.3, 0.07, 0, 4); g.use(STONE); beam(g, p.p(c - w / 2 - 0.12, 2.72, 0.02), p.p(c, 3.82, 0.02), 0.3, 0.2, [0.001, 1, 0]); beam(g, p.p(c, 3.82, 0.02), p.p(c + w / 2 + 0.12, 2.72, 0.02), 0.3, 0.2, [0.001, 1, 0]); slab(g, f, c - w / 2, 0, c + w / 2, 0.3, d, d + 0.35, 'b'); }
    g.use(BRICK); slab(g, f, c - w / 2, 0, c + w / 2, 2.75, 0, d - 0.001, 'tb'); g.use(METAL); for (const s of [-1, 1]) facet(g, null, f.p(c + s * (w / 2 + 0.14), 2.68, 0), f.p(c + s * (w / 2 + 0.14), 2.68, d + 0.14), f.p(c, 3.88, d + 0.14), f.p(c, 3.88, 0)); if (hi) { g.use(STONE); slab(g, f, 0, 3.6, c < 3 ? f.len : c - 1.2, 3.74, 0, 0.09, 'lr'); g.use(RING); slab(g, f, 0, 0, f.len, 0.9, 0, 0.1, 'b'); }
  }
  for (const f of [F(16.9, -7.3, 14.6, -7.3), F(14.4, 7.9, 16.9, 7.9)]) ruin(g, hi, f, [[0, H], [f.len, H]], [{ c: f.len / 2, w: 0.7, v0: 3.4, vs: 4.7 }], { ends: 'lr' });
}
/** Long sides: the north transept still has its gable, the south one is gone. */
function sides(g: Geo, hi: boolean): void {
  const n = F(14.95, -15.12, -13.9, -15.18), p = 7.35, q = 21.6, m = (p + q) / 2; ruin(g, hi, n, [[0, H], [p, H], [p, 8.3], [p + 0.9, 8.3], [m - 1, 12.6], [m + 1, 12.6], [q - 0.9, 8.3], [q, 8.3], [q, H], [n.len, H]], [{ c: m, w: 2.2, v0: 4.4, vs: 8.4, ring: 0.3, open: true }, { c: m - 2.6, w: 1.6, v0: 4.4, vs: 7.2, ring: 0.26, open: true }, { c: m + 2.6, w: 1.6, v0: 4.4, vs: 7.2, ring: 0.26, open: true }, ...[2, 5.2, 23.6, 26.8].map((c): Gap => ({ c, w: 1.3, v0: 3.9, vs: 5.4, ring: 0.2 })), ...[2, 5.2, 9.6, m, 19.3, 23.6, 26.8].map((c): Gap => ({ c, w: 1.2, v0: 1, vs: 2.4, k: 0 }))]);
  const e = F(7.5, 15.75, 14.4, 15.75), w = F(-14.4, 15.68, -7.3, 15.72); ruin(g, hi, e, [[0, H + 0.6], [1.4, H], [e.len, H]], [{ c: 2.3, w: 1.3, v0: 3.9, vs: 5.4, ring: 0.2 }, { c: 5, w: 1.3, v0: 3.9, vs: 5.4, ring: 0.2 }, { c: 2.4, w: 1.15, v0: 1, vs: 2.5, ring: 0.2 }, { c: 5.1, w: 1.2, v0: 1, vs: 2.4, k: 0 }]);
  ruin(g, hi, w, [[0, H], [w.len - 1.6, H], [w.len, H + 0.7]], [{ c: 2, w: 1.3, v0: 3.9, vs: 5.4, ring: 0.2 }, { c: 4.8, w: 1.3, v0: 3.9, vs: 5.4, ring: 0.2 }, { c: 2, w: 1.2, v0: 1, vs: 2.4, k: 0 }, { c: 4.8, w: 1.2, v0: 1, vs: 2.4, k: 0 }]);
  for (const f of [n, e, w]) if (hi) { g.use(STONE); for (const [a, b] of f === n ? [[0, n.len]] : [[0, f.len]]) { slab(g, f, a!, 3.3, b!, 3.45, 0, 0.09, 'lr'); g.use(RING); slab(g, f, a!, 0, b!, 0.7, 0, 0.1, 'b'); } }
  // piers that held the lost gable, steel props beside them, the hoarding with concrete blocks at its foot
  for (const [x, s] of [[-7.3, 1], [7.5, -1]] as const) { const a = ringRect(x - 0.65, 14.9, x + 0.65, 16.2); g.use(BRICK); for (const f of Face.ring(a)) sheet(g, f, rect(0, 0, f.len, 9.3)); g.use(METAL); g.box(x, 9.38, 15.55, 1.45, 0.16, 1.45); if (hi) { g.use(STONE); for (const f of Face.ring(a)) slab(g, f, -0.04, 7.2, f.len + 0.04, 7.42, 0, 0.08, 'lr'); g.use(WRAP); sheet(g, F(x + s * 0.66, s > 0 ? 16.1 : 15, x + s * 0.66, s > 0 ? 15 : 16.1), rect(0, 3, 1.1, 9.1), [], 0.01); }
    g.use(STEEL); beam(g, [x + s * 1.1, 0.2, 14.3], [x + s * 1.1, 8.6, 14.3], 0.28); beam(g, [x + s * 1.1, 8, 14.3], [x + s * 5.2, 0.35, 14.3], 0.24); beam(g, [x + s * 0.9, 0.3, 14.3], [x + s * 5.6, 0.3, 14.3], 0.3); if (hi) beam(g, [x + s * 1.1, 4.3, 14.3], [x + s * 3.05, 4.3, 14.3], 0.16); }
  const h = F(-6.65, 15.9, 6.85, 15.9); g.use(HOARD); sheet(g, h, rect(0, 0, h.len, 2.75)); sheet(g, h.back(-0.08), rect(0, 0, h.len, 2.75)); g.quad(h.p(0, 2.75, 0), h.p(h.len, 2.75, 0), h.p(h.len, 2.75, -0.08), h.p(0, 2.75, -0.08)); if (hi) { g.use(CH.soot); for (let u = 1.22; u < h.len; u += 1.22) sheet(g, h, rect(u - 0.01, 0.15, u + 0.01, 2.75), [], 0.01); g.use(M.concrete); for (let u = 0.8; u < h.len - 0.8; u += 2.45) slab(g, h, u - 0.75, 0, u + 0.75, 0.72, 0.03, 0.65, 'b'); }
}
/** The apse of five sides with three small windows in each, metal caps on the piers at its corners; the walls beside it. */
function west(g: Geo, hi: boolean): void {
  for (const f of [F(-13.9, -15.15, -14.2, -7.9), F(-14.4, 7.8, -14.4, 15.7)]) { ruin(g, hi, f, [[0, H], [f.len, H]], [{ c: f.len / 2 - 1.5, w: 1.2, v0: 3.9, vs: 5.4, ring: 0.2 }, { c: f.len / 2 + 1.5, w: 1.2, v0: 3.9, vs: 5.4, ring: 0.2 }, { c: f.len / 2, w: 1.2, v0: 1, vs: 2.4, k: 0 }], { ends: 'lr' }); }
  const r: V2[] = [[-14.2, -7.9], [-18.3, -5.7], [-20.25, -2], [-20.25, 1.9], [-18.4, 5.6], [-14.4, 7.8]]; for (let i = 0; i + 1 < r.length; i++) { const [a, b] = [r[i]!, r[i + 1]!], f = F(a[0], a[1], b[0], b[1]), m = f.len / 2; ruin(g, hi, f, [[0, H], [f.len, H]], [-1.05, 0, 1.05].map((o): Gap => ({ c: m + o, w: 0.72, v0: 3.7, vs: 5.3 + (o ? 0 : 0.25), ring: 0.16, open: i > 0 && i < 4 })), { ends: 'lr' }); if (hi) { g.use(STONE); slab(g, f, 0, 3.05, f.len, 3.2, 0, 0.09, 'lr'); } }
  for (const [x, z] of r.slice(1, 5)) { const l = Math.hypot(x + 14, z), c: V2 = [x - ((x + 14) / l) * -0.1, z + (z / l) * 0.1]; g.use(BRICK); g.cylinder([c[0], 0, c[1]], [c[0], 6.3, c[1]], 0.62, 0.55, 6, false); g.use(METAL); g.cylinder([c[0], 6.3, c[1]], [c[0], 6.9, c[1]], 0.68, 0.2, 6, true); }
  // gravel where the floor was
  g.use(GRAVEL); g.cap([14.4, 7.9, 14.4, -7.3, 14.9, -15.1, -13.9, -15.1, -14.2, -7.9, -18.3, -5.7, -20.2, -2, -20.2, 1.9, -18.4, 5.6, -14.4, 7.8, -14.4, 15.7, 14.4, 15.7], 0.17); g.cap(ringRect(14.4, FN, FX - TH, FS), 0.17);
}
/** Lawn fence towards Gladstone Avenue with an open gate, the board with the name, the blue plaque. */
function garden(g: Geo): void {
  const x = 28.6; g.use(CH.iron); for (const [a, b] of [[-15, -1.3], [1.9, 16]] as const) { for (const v of [0.35, 1.2]) g.box(x, v, (a + b) / 2, 0.035, 0.035, b - a, 'zZ'); for (let z = a; z <= b + 0.01; z += 0.2) g.box(x, 0.82, z, 0.022, 1.3, 0.022, 'yY'); for (const z of [a, b]) { g.box(x, 0.85, z, 0.12, 1.45, 0.12, 'y'); g.cylinder([x, 1.57, z], [x, 1.75, z], 0.08, 0, 4, false); } }
  g.use(M.concrete); g.quad([24.6, 0.165, 2.6], [31, 0.165, 2.6], [31, 0.165, -2], [24.6, 0.165, -2]); const f = F(26.6, 9, 26.6, 6.2); g.use(M.paintBlack); for (const u of [0.05, f.len - 0.15]) slab(g, f, u, 0, u + 0.1, 2.1, -0.1, 0); slab(g, f, 0, 0.85, f.len, 2.15, -0.12, 0.02, ''); const b = f.back(-0.12); sheet(g, b, rect(0, 0.85, b.len, 2.15)); g.use(M.paintWhite); sheet(g, f, rect(0.08, 0.93, f.len - 0.08, 2.07), [], 0.04); text(g, f, "ST. ANNE'S", f.len / 2, 1.5, 0.3, { center: true, weight: 0.16, depth: 0, d: 0.052, face: M.paintBlack, side: M.paintBlack });
  const p = F(26.8, -5.2, 26.8, -6.2), k = p.back(-0.05), blue = defineMaterial('lm.stanne.plaque', { color: [0.04, 0.09, 0.3], rough: 0.4 }); g.use(L.alu); slab(g, p, 0.45, 0, 0.55, 1.35, -0.05, 0, ''); g.use(blue); slab(g, p, 0, 1.2, 1, 2, -0.05, 0.03, ''); sheet(g, k, rect(0, 1.2, 1, 2)); g.use(L.brass); for (let i = 0; i < 5; i++) sheet(g, p, rect(0.12, 1.3 + i * 0.1, 0.88, 1.335 + i * 0.1), [], 0.042);
}
function build(hi: boolean): Geo { const g = new Geo(); front(g, hi); wings(g, hi); sides(g, hi); west(g, hi); if (hi) garden(g); return clean(g); }

export const stAnnes: LandmarkDef = {
  id: 'st-annes', name: "St. Anne's Anglican Church", blurb: 'Its painted dome by J.E.H. MacDonald and his friends was lost in the fire of 9 June 2024. The walls were kept, and the parish is building again between them.', x: OX, z: OZ, yaw: 0,
  clear: [[-3745.5, -1550.4, -3745.5, -1519, -3705, -1519, -3705, -1550.4]], view: lookFrom(-3680, -1521, -3706, -1534),
  build: () => ({ geo: build(true), far: build(false), lights: [], solid: [[14.95, -15.2, -13.9, -15.2, -14.2, -8, -18.4, -5.8, -20.4, -2, -20.4, 2, -18.5, 5.7, -14.5, 7.9, -14.5, 15.8, 14.4, 15.8, 14.4, 7.95, 19.95, 7.95, 19.95, -7.35, 14.95, -7.35].map((v, i) => v + (i % 2 ? OZ : OX))] }),
};
