/**
 * What stands on the floor before Union Station, after photographs of 2018 to 2026 (docs/credits/landmarks.md): the pillar clock and the Monument to Multiculturalism in the middle, a tall sign
 * pillar before each portico, posts that say where to pick somebody up, banners between the columns. Names appear in plain lettering, no emblems. Same frame as union-station.ts.
 */
import { defineMaterial } from '../../core/materials.ts';
import { Geo, type V3 } from '../../core/geo.ts';
import { Face, beam, circle, hands, lerp, ringRect, sheet, slab } from './kit.ts';
import { letters } from './letters.ts';
import { Emit, L, M } from './mats.ts';
import type { Piece } from './types.ts';
import { U } from './union-mats.ts';

const PANEL = defineMaterial('lm.us.pillar', { color: [0.085, 0.082, 0.08], rough: 0.42, coat: 0.3 }), EDGE = defineMaterial('lm.us.pillar.edge', { color: [0.26, 0.245, 0.23], rough: 0.35, metal: 0.7 });
const LIT = defineMaterial('lm.us.pillar.light', { color: [0.82, 0.82, 0.8], rough: 0.5, emissive: [1, 0.97, 0.9], emit: 3.2, channel: Emit.Night, noSnow: true }), POSTER = defineMaterial('lm.us.pillar.poster', { color: [0.16, 0.42, 0.39], rough: 0.5, emissive: [0.12, 0.36, 0.33], emit: 0.3, channel: Emit.Night });
const BLUE = defineMaterial('lm.us.post.blue', { color: [0.02, 0.13, 0.42], rough: 0.45, emissive: [0.02, 0.13, 0.42], emit: 0.7, channel: Emit.Night }), INK = defineMaterial('lm.us.pillar.ink', { color: [0.85, 0.85, 0.83], rough: 0.5, emissive: [1, 1, 0.97], emit: 1.6, channel: Emit.Night }), DIAL = defineMaterial('lm.us.dial', { color: [0.92, 0.9, 0.84], rough: 0.4, emissive: [1, 0.93, 0.78], emit: 2.2, channel: Emit.Night });
const RED = defineMaterial('lm.us.banner.red', { color: [0.3, 0.05, 0.055], rough: 0.92 }), TEAL = defineMaterial('lm.us.banner.teal', { color: [0.06, 0.27, 0.26], rough: 0.92 }), PALE = defineMaterial('lm.us.banner.pale', { color: [0.66, 0.65, 0.62], rough: 0.92 });

/** Where they stand: clock, monument, sign pillars, posts at the kerb, banners (bay between two columns, colour). */
const CLOCK = [-0.4, -35.4] as const, MONUMENT = [0, -30.9] as const, PILLARS = [[-26, -33], [24.5, -34.6]] as const, POSTS = [[21, -47.4], [-33, -47.4]] as const;
const BANNERS: readonly (readonly [number, 'red' | 'teal' | 'pale'])[] = [[-17.68, 'pale'], [-13.26, 'red'], [-4.42, 'teal'], [4.42, 'red'], [13.26, 'teal'], [17.68, 'pale']];
const square = (h: number): number[] => ringRect(-h, -h, h, h);
/** Outlines nobody walks through. */
export const PLAZA_SOLID: number[][] = [...[[...CLOCK, 0.45], ...PILLARS.map((p) => [...p, 0.6]), ...POSTS.map((p) => [...p, 0.2]), [...MONUMENT, 0.75]].map(([x, z, h]) => ringRect(x! - h!, z! - h!, x! + h!, z! + h!))];

/** Four dials on a black iron pillar. */
function clock(lod: number): Geo {
  const g = new Geo(), n = lod ? 7 : 14; g.use(M.paintBlack); g.box(0, 0.22, 0, 0.72, 0.16, 0.72); g.box(0, 0.42, 0, 0.58, 0.28, 0.58, 'y'); g.lathe(0, 0, [[0.29, 0.56], [0.24, 0.66], [0.17, 0.8], [0.155, 1.2], [0.18, 1.24], [0.18, 1.3], [0.13, 1.36], [0.115, 3.05], [0.16, 3.1], [0.16, 3.16], [0.12, 3.22], [0.25, 3.46], [0.36, 3.54]], n); g.bevelBox(0, 4, 0, 0.92, 0.94, 0.92, 0.05);
  g.box(0, 4.5, 0, 1.02, 0.07, 1.02); g.lathe(0, 0, [[0.6, 4.53], [0.42, 4.62], [0.3, 4.76], [0.12, 4.86], [0.07, 5], [0.1, 5.06], [0.012, 5.24]], lod ? 6 : 12); if (!lod) for (const x of [-1, 1]) for (const z of [-1, 1]) g.lathe(x * 0.44, z * 0.44, [[0.05, 4.53], [0.06, 4.6], [0.02, 4.66], [0.035, 4.72], [0.004, 4.8]], 6);
  for (const f of Face.ring(square(0.46))) { g.use(DIAL); sheet(g, f, circle(0.46, 4, 0.36, lod ? 12 : 28), [], 0.012); g.use(M.paintBlack); if (!lod) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = i % 3 ? 0.008 : 0.015, P = (r: number, q: number): V3 => f.p(0.46 + c * r - s * q, 4 + s * r + c * q, 0.018); g.quad(P(0.27, -w), P(0.335, -w), P(0.335, w), P(0.27, w)); } const bar = (r: number, d: number): void => { const P = (w: number, q: number): V3 => f.p(0.46 + w, 4 + q, d); g.quad(P(-0.014, -0.05), P(0.014, -0.05), P(0.009, r), P(-0.009, r)); }; hands(g, f, 0.46, 4, () => bar(0.19, 0.024), () => bar(0.28, 0.03)); }
  return g;
}
/** A man inside a globe of meridians joins two of them; doves carry the others up. The pedestal is a pillar of stone with a slot in its front. */
function monument(lod: number): Geo {
  const g = new Geo(), top = 2.2, R = 1.42, cy = top + 1.42, n = lod ? 5 : 9; g.use(U.smooth); g.box(0, 0.17, 0, 1.24, 0.1, 1.24); const w = 0.52; g.extrude(square(w), 0.22, top - 0.18, { top: false }); g.box(0, top - 0.09, 0, 1.2, 0.18, 1.2); g.box(0, 0.32, 0, 1.12, 0.16, 1.12, 'y');
  g.use(U.carve); for (const f of Face.ring(square(w + 0.004))) { sheet(g, f, [[w - 0.2, 0.62], [w + 0.2, 0.62], [w + 0.2, 1.78], [w - 0.2, 1.78]], [], 0); } g.use(U.smooth); if (!lod) for (const f of Face.ring(square(w))) { slab(g, f, w - 0.27, 0.56, w - 0.2, 1.84, 0, 0.035, 'tb'); slab(g, f, w + 0.2, 0.56, w + 0.27, 1.84, 0, 0.035, 'tb'); slab(g, f, w - 0.27, 1.78, w + 0.27, 1.86, 0, 0.05); slab(g, f, w - 0.27, 0.54, w + 0.27, 0.62, 0, 0.05); }
  g.use(L.bronze); g.lathe(0, 0, [[0.34, top], [0.3, top + 0.06], [0.12, top + 0.1]], lod ? 7 : 12);
  // he leans back, one arm up to the meridian he holds, the other out to the side
  const limb = (a: V3, b: V3, r0: number, r1: number): void => { g.cylinder(a, b, r0, r1, lod ? 5 : 8, 'top'); }, hip: V3 = [0.12, top + 0.98, 0], chest: V3 = [0.24, top + 1.5, 0], head: V3 = [0.33, top + 1.86, 0]; limb([-0.12, top + 0.04, 0.1], [0, top + 0.52, 0.12], 0.055, 0.08); limb([0, top + 0.52, 0.12], [hip[0], hip[1], 0.08], 0.08, 0.1); limb([0.02, top + 0.04, -0.12], [0.1, top + 0.54, -0.12], 0.055, 0.08); limb([0.1, top + 0.54, -0.12], [hip[0], hip[1], -0.08], 0.08, 0.1); g.ellipsoid([hip[0], hip[1] + 0.02, 0], [0.13, 0.13, 0.18], n, 5); g.ellipsoid([0.19, top + 1.27, 0], [0.12, 0.3, 0.17], n, 6); g.ellipsoid([chest[0], chest[1], 0], [0.13, 0.17, 0.23], n, 5); limb([0.27, top + 1.62, 0], head, 0.055, 0.05); g.ellipsoid(head, [0.095, 0.125, 0.09], n, 6);
  limb([0.25, top + 1.56, 0.2], [0.42, top + 1.78, 0.34], 0.055, 0.045); limb([0.42, top + 1.78, 0.34], [0.72, top + 2.06, 0.3], 0.045, 0.03); limb([0.25, top + 1.56, -0.2], [0.34, top + 1.72, -0.46], 0.055, 0.045); limb([0.34, top + 1.72, -0.46], [0.56, top + 2, -0.7], 0.045, 0.03);
  const M8 = 8, S = lod ? 5 : 11; for (let i = 0; i < M8; i++) { const a = ((i + 0.5) / M8) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), P = (t: number): V3 => { const q = lerp(-1.3, 0.55, t), r = R * Math.cos(q); return [c * r, cy + R * Math.sin(q), s * r]; }; for (let k = 0; k < S; k++) beam(g, P(k / S), P((k + 1) / S), 0.04, 0.04, [-s, 0, c], false);
    const e = P(1), wing: V3 = [-s * 0.3, 0.15, c * 0.3], u: V3 = [c * 0.2, 0.14, s * 0.2]; g.cylinder([e[0] - u[0] * 0.5, e[1] - 0.02, e[2] - u[2] * 0.5], [e[0] + u[0], e[1] + u[1], e[2] + u[2]], 0.055, 0.02, 5); for (const o of [-1, 1]) { const t: V3 = [e[0] + wing[0] * o - u[0] * 0.3, e[1] + 0.2, e[2] + wing[2] * o - u[2] * 0.3], b: V3 = [e[0] + u[0] * 0.8, e[1] + 0.12, e[2] + u[2] * 0.8], d: V3 = [e[0] - u[0] * 0.3, e[1] + 0.02, e[2] - u[2] * 0.3]; g.face3(d, b, t); g.face3(d, t, b); } }
  const ring = lod ? 12 : 28; for (const q of [-0.62, -0.12]) { const r = R * Math.cos(q), y = cy + R * Math.sin(q); for (let i = 0; i < ring; i++) { const A = (i / ring) * Math.PI * 2, B = ((i + 1) / ring) * Math.PI * 2; beam(g, [Math.cos(A) * r, y, Math.sin(A) * r], [Math.cos(B) * r, y, Math.sin(B) * r], 0.03, 0.03, [0, 1, 0], false); } }
  return g;
}
/** Sign pillar: a poster below, four dark boxes with names in a steel frame, a cap of lit blades. */
function pillar(lod: number): Geo {
  const g = new Geo(), h = 0.43, y0 = 1.92, b = 0.86, words = [['UNION', ''], ['UP', 'EXPRESS'], ['GO', 'TRANSIT'], ['VIA', 'RAIL']] as const; g.use(PANEL); g.box(0, 0.2, 0, 1, 0.14, 1); g.use(POSTER); g.box(0, 1.08, 0, 0.98, 1.62, 0.98, 'yY'); g.use(PANEL); g.box(0, 1.9, 0, 1, 0.05, 1); g.box(0, y0 + b * 2, 0, h * 2, b * 4, h * 2, 'yY'); for (let i = 0; i < 3; i++) { g.use(LIT); g.box(0, y0 + b * 4 + 0.07 + i * 0.13, 0, h * 2 - 0.04, 0.06, h * 2 - 0.04, 'yY'); g.use(EDGE); g.box(0, y0 + b * 4 + 0.13 + i * 0.13, 0, h * 2 + 0.06, 0.05, h * 2 + 0.06); }
  g.use(EDGE); for (let i = 0; i <= 4; i++) g.box(0, y0 + b * i + (i ? 0 : 0.02), 0, h * 2 + 0.05, 0.035, h * 2 + 0.05); if (lod < 2) for (const x of [-1, 1]) for (const z of [-1, 1]) { g.box(x * h, y0 + b * 2, z * h, 0.045, b * 4, 0.045, 'yY'); }
  if (lod < 2) for (const f of Face.ring(square(h))) { g.use(INK); for (const [i, [a, c]] of words.entries()) { const v = y0 + b * i, o = { center: true, d: 0.006, tol: lod ? 0.07 : 0.012, face: INK }; if (c) { letters(g, f, 'roman', a, h, v + 0.4, a.length > 2 ? 0.24 : 0.28, o); letters(g, f, 'roman', c, h, v + 0.18, 0.12, o); } else letters(g, f, 'roman', a, h, v + 0.35, 0.155, o); } }
  if (lod < 2) for (const f of Face.ring(square(0.49))) { const o = { center: true, d: 0.006, tol: lod ? 0.07 : 0.012, face: INK }; letters(g, f, 'roman', 'UNION', 0.49, 1.46, 0.165, o); letters(g, f, 'roman', 'STATION', 0.49, 1.22, 0.128, o); }
  return g;
}
/** Post at the kerb: PICK UP, upright. */
function post(lod: number): Geo { const g = new Geo(); g.use(M.paintBlack); g.box(0, 1.75, 0, 0.3, 3.2, 0.12, 'y'); g.use(BLUE); g.box(0, 2.72, 0, 0.306, 1.1, 0.126); if (!lod) for (const s of [1, -1]) { const f = s > 0 ? Face.from(-0.15, 0.063, 0.15, 0.063) : Face.from(0.15, -0.063, -0.15, -0.063); for (const [i, c] of [...'PICKUP'].entries()) letters(g, f, 'roman', c, 0.15, 3.1 - i * 0.158 - (i > 3 ? 0.05 : 0), 0.12, { center: true, d: 0.004, tol: 0.01, face: INK }); } return g; }
/** Cloth between two columns, hung from a rod; TORONTO downwards, or a plain field with a band. */
function banner(color: 'red' | 'teal' | 'pale', lod: number): Geo {
  const g = new Geo(), w = 1.35, y0 = 6.4, y1 = 11.5, n = lod ? 1 : 10, cloth = { red: RED, teal: TEAL, pale: PALE }[color]; g.use(cloth); const P = (u: number, v: number): V3 => [(u - 0.5) * w, lerp(y0, y1, v), 0.03 * Math.sin(v * 7 + u * 3) * (1 - v)]; for (const s of [1, -1]) g.surface(lod ? 1 : 5, n, (u, v) => { const p = P(s > 0 ? u : 1 - u, v); return [p[0], p[1], p[2] + s * 0.004]; });
  g.use(U.bronze); for (const y of [y0, y1]) g.cylinder([-w / 2 - 0.06, y, 0], [w / 2 + 0.06, y, 0], 0.025, 0.025, lod ? 4 : 8); if (!lod) for (const s of [-1, 1]) g.cylinder([s * w * 0.42, y1, 0], [s * w * 0.42, 12.65, 0], 0.008, 0.008, 4);
  if (lod < 2) for (const s of [1, -1]) { const f = s > 0 ? Face.from(-w / 2, 0.036, w / 2, 0.036) : Face.from(w / 2, -0.036, -w / 2, -0.036); if (color === 'pale') { g.use(TEAL); slab(g, f, 0.16, 7, w - 0.16, 7.5, 0, 0.004, 'lrtb'); g.use(RED); slab(g, f, 0.16, 7.6, w - 0.16, 7.72, 0, 0.004, 'lrtb'); } else for (const [i, c] of [...'TORONTO'].entries()) letters(g, f, 'roman', c, w / 2, 10.72 - i * 0.6, 0.44, { center: true, d: 0.006, tol: lod ? 0.03 : 0.012, face: PALE }); }
  return g;
}

export function plazaPieces(): Piece[] {
  return [
    { id: 'union.clock', lods: [clock(0), clock(1)], lodDist: [24], maxDist: 220, at: [[CLOCK[0], 0, CLOCK[1], 0]] }, { id: 'union.monument', lods: [monument(0), monument(1)], lodDist: [28], maxDist: 240, at: [[MONUMENT[0], 0, MONUMENT[1], Math.PI / 2]] },
    { id: 'union.pillar', lods: [0, 1, 2].map(pillar), lodDist: [12, 55], maxDist: 260, at: PILLARS.map(([x, z]) => [x, 0, z, 0]) }, { id: 'union.post', lods: [post(0), post(1)], lodDist: [30], maxDist: 160, at: POSTS.map(([x, z]) => [x, 0, z, Math.PI / 2]) },
    ...(['red', 'teal', 'pale'] as const).map((c): Piece => ({ id: `union.banner.${c}`, lods: [0, 1, 2].map((l) => banner(c, l)), lodDist: [25, 90], maxDist: 280, at: BANNERS.filter((b) => b[1] === c).map(([x]) => [x, 0, -22.4, 0]) })),
  ];
}
