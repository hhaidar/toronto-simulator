/**
 * 257 Adelaide Street West, the commercial building of 1910: six storeys of tan brick, banded at both ends, stone cornice with its teeth over the ground floor, and on the right
 * of it the stone portal with the steps inside. After the photograph in the City's heritage report of 2017 (docs/credits/places-adelaide.md); outline from OpenStreetMap.
 * The upper windows are drawn by the wall shader behind the openings of the model.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { FacadeStyle, rec } from './facade.ts';
import { clean, doors, Face, lookFrom, rect, reveal, sheet, shift, slab, steps, text } from './kit.ts';
import { GL, L, litGlass } from './mats.ts';
import { bars } from './openings.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const OX = -605, OZ = -278, RING = [-615.37, -294.71, -615.1, -264.07, -610.15, -264.04, -610.16, -262.13, -594.58, -262.06, -594.43, -294.2], FACES = Face.ring(shift(RING, -OX, -OZ)), N = FACES[5]!;
const BRICK = defineMaterial('lm.257.brick', { color: [0.55, 0.425, 0.325], rough: 0.92, tex: 'brick_red' }), REDDER = defineMaterial('lm.257.portal', { color: [0.5, 0.31, 0.235], rough: 0.92, tex: 'brick_red' }), GROOVE = defineMaterial('lm.257.groove', { color: [0.25, 0.185, 0.14], rough: 0.95 }), STONE = defineMaterial('lm.257.stone', { color: [0.7, 0.655, 0.56], rough: 0.85, tex: 'limestone' }), DARKER = defineMaterial('lm.257.frieze', { color: [0.55, 0.515, 0.44], rough: 0.9, tex: 'limestone' });
const FRAME = defineMaterial('lm.257.frame', { color: [0.07, 0.07, 0.075], rough: 0.5 }), RED = defineMaterial('lm.257.red', { color: [0.5, 0.05, 0.06], rough: 0.5 }), INNER = defineMaterial('lm.257.inner', { color: [0.6, 0.54, 0.44], rough: 0.8 }), GLOBE = defineMaterial('lm.257.globe', { color: [0.9, 0.88, 0.82], rough: 0.4, emissive: [1, 0.86, 0.64], emit: 5, channel: Emit.Night });

/** Ground, top of the ground floor, height of a storey above it, roof; bay of the wall shader and its window. */
const G = 0.15, FOOT = 5.6, TOP = 22.27, F = (TOP - 0.55 - FOOT) / 5, BAY = 3, SILL = 0.45, HEAD = 0.35;
/** Windows of the upper storeys as the wall shader puts them. */
const upper = (f: Face): V2[][] => { const n = Math.max(1, Math.round(f.len / BAY)), w = f.len / n, out: V2[][] = []; for (let s = 0; s < 5; s++) for (let i = 0; i < n; i++) out.push(rect((i + 0.2) * w, FOOT + s * F + SILL, (i + 0.8) * w, FOOT + (s + 1) * F - HEAD)); return out; };
const W = N.len / 7, END: [number, number][] = [[0, W], [N.len - W, N.len]];
/** Openings of the ground floor, metres from the left end: windows, those of the basement, the brick portal, the stone portal, the small door with the window above it. */
const LOWER: { r: V2[]; n: number; rows?: number[] }[] = [{ r: rect(1.07, 2.4, 2.27, 4.62), n: 1 }, { r: rect(6.6, 2.4, 8.2, 4.62), n: 2 }, { r: rect(9.4, 2.4, 11.3, 4.62), n: 2 }, { r: rect(6.5, 0.36, 8.2, 1.42), n: 2 }, { r: rect(9.4, 0.36, 11.3, 1.42), n: 2 }, { r: rect(1.07, 0.36, 2.27, 1.2), n: 1 }, { r: rect(18.75, 3.3, 19.75, 4.62), n: 1 }];
const BRICKED = rect(3.55, G, 5.3, 3.7), PORTAL = rect(13.2, G, 16.7, 3.62), SMALL = rect(18.72, G, 19.75, 2.4), LANDING = 1.14, DEEP = -2.1;

/** The two pairs of doors, metres from the left; height of a leaf and of the fanlight above it. */ const PAIRS = [[0.14, 1.66], [1.84, 3.36]] as const, LEAF = 2.04, LIGHT = 2.36;
/** Two pairs of brass doors under fanlights, their glass mirrors the street. `d`: the wall of the doors, its foot on the landing. */
function entrance(g: Geo, d: Face, H: number): void {
  const holes = PAIRS.map(([a, b]) => rect(a, 0, b, LIGHT)); g.use(INNER); sheet(g, d, rect(0, 0, d.len, H), holes); for (const h of holes) reveal(g, d, h, 0, -0.12, true);
  const light = (u0: number, v0: number, u1: number, v1: number, w: number, deep: number): void => { g.use(GL.warm); sheet(g, d, rect(u0, v0, u1, v1), [], -0.06); g.use(L.brass); for (const [a, b, c, e, skip] of [[u0, v0, u0 + w, v1, 'tb'], [u1 - w, v0, u1, v1, 'tb'], [u0 + w, v0, u1 - w, v0 + w, 'lr'], [u0 + w, v1 - w, u1 - w, v1, 'lr']] as const) slab(g, d, a, b, c, e, -0.06, -0.06 + deep, skip); };
  for (const [a, b] of PAIRS) {
    const m = (a + b) / 2; g.use(FRAME); sheet(g, d, rect(a, 0, b, LIGHT), [], -0.075); light(a, LEAF, b, LIGHT, 0.045, 0.03);
    for (const [p, q, s] of [[a, m, 1], [m, b, -1]] as const) { light(p + 0.006, 0.012, q - 0.006, LEAF, 0.075, 0.025); g.use(L.brass); slab(g, d, p + 0.08, 0.085, q - 0.08, 0.24, -0.065, -0.04); const u = s > 0 ? q - 0.045 : p + 0.045; slab(g, d, u - 0.012, 0.85, u + 0.012, 1.3, 0.015, 0.038); for (const v of [0.89, 1.24]) slab(g, d, u - 0.009, v, u + 0.009, v + 0.022, -0.036, 0.016); }
  }
  g.use(L.graniteDark); g.quad(d.p(0, 0.004, 0), d.p(d.len, 0.004, 0), d.p(d.len, 0.004, -0.08), d.p(0, 0.004, -0.08));
}

function build(hi: boolean): Geo {
  const g = new Geo();
  FACES.forEach((f, i) => { if (f === N) return; g.use(BRICK); sheet(g, f, rect(0, 0, f.len, FOOT)); if (hi && f.len > 4) sheet(g, f, rect(0, FOOT, f.len, TOP), f.len > 12 && i !== 0 ? upper(f) : [], 0.03); g.use(STONE); slab(g, f, 0, TOP - 0.24, f.len, TOP + 0.02, 0, 0.07, 'lr'); });
  const f = N, U = f.len, main = 0.11, end = 0.24, glass = upper(f);
  // upper wall: spandrels, piers between the windows, the two banded ends with narrower windows
  g.use(BRICK); sheet(g, f, rect(W, FOOT, U - W, 21.4), hi ? glass.filter((_, i) => i % 7 > 0 && i % 7 < 6) : [], main); for (let i = 1; i <= 6; i++) slab(g, f, i * W - (i > 1 ? 0.55 : 0), FOOT, i * W + (i < 6 ? 0.55 : 0), 21.4, main, main + 0.08, 'tb');
  const slots: V2[][] = []; for (const [a, b] of END) { const c = (a + b) / 2, l = [0, 1, 2, 3, 4].map((s) => rect(c - 0.56, FOOT + s * F + SILL, c + 0.56, FOOT + (s + 1) * F - HEAD)); slots.push(...l); g.use(BRICK); sheet(g, f, rect(a, FOOT, b, 21.4), hi ? l : [], end); for (const u of [a, b]) { const s = u === a ? -1 : 1, q = (v: number, d: number) => f.p(u, v, d); if (s < 0) g.quad(q(FOOT, 0), q(FOOT, end), q(21.4, end), q(21.4, 0)); else g.quad(q(FOOT, end), q(FOOT, 0), q(21.4, 0), q(21.4, end)); } }
  if (hi) {
    for (const l of glass.filter((_, i) => i % 7 > 0 && i % 7 < 6)) { g.use(BRICK); reveal(g, f, l, main, 0); } for (const l of slots) { g.use(BRICK); reveal(g, f, l, end, 0); }
    g.use(GROOVE); for (const [a, b] of END) for (let v = FOOT + 0.5; v < 21.1; v += 0.36) { const l = slots.find((q) => q[0]![0] > a && q[0]![0] < b && v > q[0]![1] - 0.16 && v < q[2]![1]), cut = l ? [[a, l[0]![0]], [l[1]![0], b]] : [[a, b]]; for (const [p, q] of cut) g.quad(f.p(p!, v, end + 0.006), f.p(q!, v, end + 0.006), f.p(q!, v + 0.04, end + 0.006), f.p(p!, v + 0.04, end + 0.006)); }
    g.use(REDDER); for (const s of [0, 1]) for (const [a, b] of END) { const c = (a + b) / 2, v = FOOT + (s + 1) * F - HEAD; for (let i = -3; i <= 3; i++) { const x0 = (i - 0.44) * 0.17, x1 = (i + 0.44) * 0.17; g.quad(f.p(c + x0, v, end + 0.03), f.p(c + x1, v, end + 0.03), f.p(c + x1 * 1.6, v + 0.46 - Math.abs(i) * 0.03, end + 0.03), f.p(c + x0 * 1.6, v + 0.46 - Math.abs(i) * 0.03, end + 0.03)); } }
    g.use(STONE); for (const l of [...glass.filter((_, i) => i % 7 > 0 && i % 7 < 6), ...slots]) { const e = slots.includes(l), d = e ? end : main, o = e ? 0.16 : 0.07; slab(g, f, l[0]![0] - o, l[0]![1] - 0.15, l[1]![0] + o, l[0]![1], d, d + 0.14, ''); }
  }
  g.use(STONE); for (const s of [3, 4]) slab(g, f, W, FOOT + s * F - 0.2, U - W, FOOT + s * F - 0.05, main, main + 0.1, 'lr'); slab(g, f, 0, 21.4, U, TOP + 0.05, 0, 0.2); for (const [a, b] of END) slab(g, f, a, 21.4, b, TOP + 0.42, 0, end + 0.05); g.quad(f.p(0, TOP + 0.05, 0.2), f.p(U, TOP + 0.05, 0.2), f.p(U, TOP + 0.05, -0.4), f.p(0, TOP + 0.05, -0.4));
  // cornice over the ground floor: frieze, teeth, projecting stone
  g.use(DARKER); slab(g, f, 0, 4.86, U, 5.42, 0, 0.3); g.use(STONE); slab(g, f, 0, 5.42, U, 5.56, 0, 0.38); slab(g, f, 0, 5.7, U, 6, 0, 0.62); g.use(DARKER); slab(g, f, 0, 5.56, U, 5.7, 0, 0.4, 'tb'); if (hi) { g.use(STONE); for (let u = 0.08; u < U - 0.1; u += 0.27) slab(g, f, u, 5.56, u + 0.14, 5.7, 0.4, 0.52, 't'); }
  // ground floor of brick, its openings
  const low = 0.2, q = f.sub(0, U, 0, low); g.use(BRICK); sheet(g, q, rect(0, 0, U, 4.86), hi ? [...LOWER.map((o) => o.r), BRICKED, PORTAL, SMALL] : [PORTAL]); if (!hi) { g.use(GL.dim); for (const o of LOWER) sheet(g, q, o.r, [], 0.015); g.use(RED); sheet(g, q, BRICKED, [], 0.015); g.use(FRAME); sheet(g, q, SMALL, [], 0.015); g.use(INNER); sheet(g, f, PORTAL, [], -0.4); g.use(STONE); slab(g, q, 12.4, 0, 13.2, 3.62, 0, 0.14, 'b'); slab(g, q, 16.7, 0, 17.5, 3.62, 0, 0.14, 'b'); slab(g, q, 12.4, 3.62, 17.5, 4.86, 0, 0.14); return clean(g); }
  LOWER.forEach((o, i) => { g.use(BRICK); reveal(g, q, o.r, 0, -0.26); g.use(o.r[0]![1] < 1 ? GL.dim : litGlass((i * 0.37) % 1)); sheet(g, q, o.r, [], -0.26); bars(g, q, o.r, o.n, o.rows ?? [], FRAME, 0.06, 0.06, 0.26); g.use(STONE); slab(g, q, o.r[0]![0] - 0.16, o.r[0]![1] - 0.2, o.r[1]![0] + 0.16, o.r[0]![1], 0, 0.12, ''); });
  { const [a, b] = [3.55, 5.3]; g.use(REDDER); for (const [u, v] of [[3, a], [b, 5.85]] as const) slab(g, q, u, 0, v, 3.7, 0, 0.13, 'b'); slab(g, q, 3, 3.7, 5.85, 4.5, 0, 0.13); reveal(g, q, BRICKED, 0.13, -0.5, true); const d = q.sub(a, b, G, -0.5); g.use(FRAME); sheet(g, d, rect(0, 0, d.len, 3.55), [], -0.02); g.use(GL.dim); sheet(g, d, rect(0, 2.35, d.len, 3.55), [], 0.01); g.use(FRAME); slab(g, d, 0, 2.28, d.len, 2.4, 0, 0.06, 'lr'); doors(g, d, 0, d.len, 2.3, 2, { frame: RED, glass: GL.dim, pull: L.brass }); g.use(BRICK); g.quad(q.p(a, G + 0.01, 0.13), q.p(b, G + 0.01, 0.13), q.p(b, G + 0.01, -0.5), q.p(a, G + 0.01, -0.5)); }
  { g.use(STONE); reveal(g, q, SMALL, 0.06, -0.3, true); slab(g, q, 18.5, 0, 18.72, 3.1, 0, 0.06, 'b'); slab(g, q, 19.75, 0, 19.97, 3.1, 0, 0.06, 'b'); slab(g, q, 18.72, 2.4, 19.75, 3.1, 0, 0.06); const d = q.sub(18.72, 19.75, G, -0.3); g.use(FRAME); sheet(g, d, rect(0, 0, d.len, 2.25), [], -0.02); g.use(STONE); g.quad(q.p(18.72, G + 0.01, 0.06), q.p(19.75, G + 0.01, 0.06), q.p(19.75, G + 0.01, -0.32), q.p(18.72, G + 0.01, -0.32)); doors(g, d, 0, d.len, 2.25, 1, { frame: L.alu, glass: GL.dim, pull: L.alu }); }
  // the stone portal: posts with the number, lintel, steps inside, two pairs of doors in brass
  g.use(STONE); slab(g, q, 12.4, 0, 13.2, 3.62, 0, 0.14, 'b'); slab(g, q, 16.7, 0, 17.5, 3.62, 0, 0.14, 'b'); slab(g, q, 12.4, 3.62, 17.5, 4.86, 0, 0.14); for (const u of [12.4, 16.7]) { slab(g, q, u - 0.06, 0, u + 0.86, 0.75, 0.14, 0.2, 'b'); g.use(FRAME); sheet(g, q, Array.from({ length: 32 }, (_, i): V2 => [u + 0.4 + Math.cos((i / 32) * Math.PI * 2) * 0.25, 1.72 + Math.sin((i / 32) * Math.PI * 2) * 0.15]), [], 0.155); text(g, q, '257', u + 0.4, 1.65, 0.14, { center: true, face: STONE, d: 0.162, weight: 0.18 }); g.use(STONE); }
  g.use(INNER); for (const [u, s] of [[13.2, 1], [16.7, -1]] as const) { const p = (v: number, d: number) => q.p(u, v, d); if (s > 0) g.quad(p(G, 0.14), p(G, DEEP), p(3.62, DEEP), p(3.62, 0.14)); else g.quad(p(G, DEEP), p(G, 0.14), p(3.62, 0.14), p(3.62, DEEP)); } g.quad(q.p(13.2, 3.62, DEEP), q.p(16.7, 3.62, DEEP), q.p(16.7, 3.62, 0.14), q.p(13.2, 3.62, 0.14)); g.use(L.graniteDark); steps(g, q, 13.2, 16.7, G, 6, (LANDING - G) / 6, 0.27, -1.5, false); g.quad(q.p(13.2, LANDING, -1.5), q.p(16.7, LANDING, -1.5), q.p(16.7, LANDING, DEEP), q.p(13.2, LANDING, DEEP));
  { const d = q.sub(13.2, 16.7, LANDING, DEEP); entrance(g, d, 3.62 - LANDING); g.use(L.brass); for (const [u, w] of [[13.29, 13.2], [16.61, 16.7]] as const) { const rail: [number, number][] = [[G + 0.9, 0], [LANDING + 0.92, -1.5], [LANDING + 0.92, DEEP + 0.15]]; g.tube(rail.map(([v, e]) => q.p(u, v, e)), 0.021, 10); for (const [v, e] of [rail[0]!, rail[2]!]) g.ellipsoid(q.p(u, v, e), [0.023, 0.023, 0.023], 10, 6); for (const t of [0.08, 0.5, 0.95]) { const v = G + 0.9 + (LANDING + 0.02 - G) * t, e = -1.5 * t; g.tube([q.p(u, v - 0.012, e), q.p(u, v - 0.07, e), q.p(w, v - 0.07, e)], 0.009, 6); } } }
  { const p = q.p(17.1, 3.5, 0.32); g.use(FRAME); slab(g, q, 17.06, 3.3, 17.14, 3.4, 0.14, 0.34); g.use(GLOBE); g.ellipsoid(p, [0.13, 0.13, 0.13], 10, 7); const c = q.p(14.95, 3.6, -0.9); g.box(c[0], c[1], c[2], 0.5, 0.03, 0.5); }
  return clean(g);
}

function make(): LandmarkBuild {
  const portal = N.sub(13.2, 16.7, 0, 0.2), at = (u: number, d: number): number[] => { const p = portal.p(u, 0, d); return [p[0] + OX, p[2] + OZ]; }, inside = [...at(0, 0), ...at(0, DEEP), ...at(portal.len, DEEP), ...at(portal.len, 0)];
  return {
    geo: build(true), far: build(false), solid: [[...RING, ...inside]],
    buildings: [rec(RING, FOOT, TOP, FacadeStyle.ModernPodium, { wall: [140, 108, 83], glass: [54, 61, 67], trim: [40, 40, 42], floorH: F, bayW: BAY, skin: { win: [0.6, SILL] }, seed: 25183 })],
    lights: [{ pos: N.p(14.95, 3.4, -0.7), color: [1, 0.84, 0.6], intensity: 16, range: 6 }, { pos: N.p(17.1, 3.5, 0.75), color: [1, 0.86, 0.64], intensity: 10, range: 6 }],
  };
}

export const adelaide257: LandmarkDef = {
  id: 'adelaide-257', name: '257 Adelaide Street West', blurb: 'Offices and workshops of 1910 in tan brick, with a stone cornice and portal.', x: OX, z: OZ, yaw: 0,
  clear: [[-607.6, -279, -607.6, -270, -600, -270, -600, -279]], view: lookFrom(-601, -316, -605, -294), build: make,
};
