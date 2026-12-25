/**
 * First Evangelical Lutheran Church on Bond Street, 1898: a small Gothic church of brick, rendered pale grey, its gable between a low porch and a corner tower with a spire of brown sheet metal.
 * Model axes: x east (to the street), z south, origin on the ridge. Outline and the order of porch, gable and tower come from OpenStreetMap, ridge, tower and rear hall from the City's survey,
 * the openings of the front from a photograph; the sides and the back are not in any photograph we found and are kept plain (docs/credits/landmarks.md).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { CH, buttress, coping, cross, door, facet, gabled, pierced, plinth, slope, spire, win, type Dress, type Hole } from './church-kit.ts';
import { Face, ccw, clean, lookFrom, rect, ringRect, sheet, slab } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = 478, OZ = -1012;
const T: Dress = { wall: CH.cement, trim: CH.cement, roof: CH.slate, metal: CH.russet, frame: CH.russet };
/** Front and back of the nave, its walls, eave and ridge; aisles; the tower's front, its walls and their top. */
const F = 12.8, B = -10.3, S = 2.9, N = -3.3, EAVE = 8.6, RIDGE = 12.1, AS = 5.4, AN = -5.8, TF = 14.3, T0 = 10.6, TN = -6.9, TOP = 10.4;

function build(hi: boolean): Geo {
  const g = new Geo(), f = Face.from(F, S, F, N), m = f.len / 2, slit = (c: number, w: number, v0: number, vs: number, o: object = {}): Hole => win(c, w, v0, vs, { k: 0.9, bars: 0, label: 0.13, depth: 0.28, glass: CH.amber, ...o });
  // the gable to the street: three lancets, the middle one taller, over a row of six
  pierced(g, f, hi, T, gabled(0, f.len, 0, EAVE, RIDGE), [slit(m, 0.44, 5.7, 9.05), slit(m - 1.45, 0.44, 5.8, 8.3), slit(m + 1.45, 0.44, 5.8, 8.3), ...[0, 1, 2, 3, 4, 5].map((i) => slit(m + (i - 2.5) * 0.86, 0.5, 1.8, 3.4, { label: 0.1, sill: false }))]);
  coping(g, f, -0.1, EAVE - 0.05, m, RIDGE + 0.14, f.len + 0.1, CH.russet, { w: 0.5, t: 0.2 }); buttress(g, f, 0, 0.62, 0, [{ y: 4.6, p: 0.75, slope: 0.5 }, { y: EAVE + 0.4, p: 0.42, gable: 0.6 }], T, hi); if (hi) { plinth(g, f, 0.62, f.len, 0.55, CH.lead, 0.14); g.use(CH.stone); slab(g, f, 0.62, 4.02, f.len, 4.16, 0, 0.1, 'lr'); slab(g, f, 0.62, 1.62, f.len, 1.78, 0, 0.12, 'lr'); }
  const back = Face.from(B, N, B, S); g.use(CH.cement); sheet(g, back, gabled(0, back.len, 6, EAVE, RIDGE)); for (const z of [S, N]) { const q = z > 0 ? Face.from(B, S, F, S) : Face.from(F, N, B, N); sheet(g, q, rect(0, 4, q.len, EAVE)); }
  const y = EAVE - 0.12, mid = (S + N) / 2; slope(g, hi, [B - 0.1, y, S + 0.02], [F - 0.1, y, S + 0.02], [F - 0.1, RIDGE, mid], [B - 0.1, RIDGE, mid], CH.slate, { gutter: CH.russet }); slope(g, hi, [F - 0.1, y, N - 0.02], [B - 0.1, y, N - 0.02], [B - 0.1, RIDGE, mid], [F - 0.1, RIDGE, mid], CH.slate, { gutter: CH.russet });
  // aisles under lean-to roofs, on the south with two little pointed dormers
  for (const [q, a, b, z, w] of [[Face.from(B, AS, 9.6, AS), B, 9.6, AS, S], [Face.from(T0, AN, B, AN), B, T0, AN, N]] as const) {
    pierced(g, q, hi, T, rect(0, 0, q.len, 4.4), z < 0 ? [2.4, 6.2, 10, 13.8, 17.6].flatMap((u) => [slit(u - 0.4, 0.45, 1.8, 3.2, { label: 0.08 }), slit(u + 0.4, 0.45, 1.8, 3.2, { label: 0.08 })]) : []); const o = z > 0 ? 0.02 : -0.02, P: [V3, V3, V3, V3] = [[a, 4.3, z + o], [b, 4.3, z + o], [b, 7.3, w], [a, 7.3, w]]; if (z > 0) slope(g, hi, P[0], P[1], P[2], P[3], CH.slate, { gutter: CH.russet }); else slope(g, hi, P[1], P[0], P[3], P[2], CH.slate, { gutter: CH.russet }); g.use(CH.cement); for (const x of [a, b]) facet(g, [x + (x === a ? 1 : -1), 5, z], [x, 4.4, z], [x, 4.4, w], [x, 7.3, w]);
    if (hi) plinth(g, q, 0, q.len, 0.55, CH.lead, 0.12); if (z < 0) continue; for (const x of [2.6, 6.4]) { const e = 4.4 + 0.5, t = 6.9, zf = z - 0.45, d = (h: number): number => z + 0.15 - ((h - 4.3) * (z + 0.15 - w)) / 3; g.use(CH.slate); g.face3([x - 0.6, e, zf], [x + 0.6, e, zf], [x, t, zf]); facet(g, null, [x - 0.6, e, zf], [x, t, zf], [x, t, d(t)]); facet(g, null, [x + 0.6, e, zf], [x, t, d(t)], [x, t, zf]); }
  }
  porch(g, hi); tower(g, hi);
  // the hall at the back
  const h = 6.56; for (const q of Face.ring(ringRect(-19.2, -7.2, -9.8, 6.9))) { pierced(g, q, hi, T, rect(0, 0, q.len, h), q.nx > 0.5 ? [] : Array.from({ length: Math.floor(q.len / 3.2) }, (_, i) => win(q.len / 2 + (i - (Math.floor(q.len / 3.2) - 1) / 2) * 3, 1.1, 1.4, 3.1, { k: 0, bars: 0, label: 0, depth: 0.16, glass: CH.amber }))); if (hi) { g.use(CH.russet); slab(g, q, 0, h - 0.14, q.len, h + 0.05, -0.1, 0.08, 'lr'); } } g.use(CH.lead); g.quad([-19.2, h, -7.2], [-19.2, h, 6.9], [-9.8, h, 6.9], [-9.8, h, -7.2]); return clean(g);
}
/** Porch south of the gable: a panelled double door behind four steps, slate roof leaning on the nave. */
function porch(g: Geo, hi: boolean): void {
  const x = 13.8, z = 5.6, h = 4.1, b = 9.6, f = Face.from(x, z, x, S); pierced(g, f, hi, T, rect(0, 0, f.len, h), [door(1.42, 1.42, 3.2, { k: 0, sill: 0.8, orders: 0, label: 0, head: 'stone', tread: 0.32, panes: false })]); const s = Face.from(b, z, x, z); pierced(g, s, hi, T, rect(0, 0, s.len, h), [win(2, 0.45, 1.8, 3, { k: 0.9, bars: 0, depth: 0.25, glass: CH.amber })]); g.use(CH.cement); sheet(g, Face.from(b, S, b, z).back(), rect(0, 0, z - S, h)); sheet(g, Face.from(x, S, F, S), rect(0, 0, x - F, h));
  const a = 0.22, y = h - 0.05, A: V3 = [11.7, 6.9, S], C: V3 = [b, 6.9, S]; g.use(CH.slate); facet(g, null, [x + a, y, z + a], [x + a, y, S], A); facet(g, null, [b, y, z + a], [x + a, y, z + a], A, C); facet(g, [12, 5, S + 1], [b, y, z + a], C, [b, y, S]); if (!hi) return;
  g.use(CH.russet); for (const q of [f, s]) slab(g, q, 0, h - 0.3, q.len, h + 0.02, 0, 0.2); g.quad([b, h - 0.3, z + 0.2], [x + 0.2, h - 0.3, z + 0.2], [x + 0.2, h - 0.3, S], [b, h - 0.3, S]); buttress(g, f, 0, 0.42, 0, [{ y: 2.9, p: 0.5, slope: 0.5 }], T, hi); g.use(CH.cement); for (const u of [0.3, 2.24]) slab(g, f, u, 0, u + 0.3, 0.85, 0, 1.35, 'b'); g.use(CH.iron); for (const u of [0.45, 2.39]) { const P = (d: number, v: number): V3 => f.p(u, v, d); g.cylinder(P(0.12, 0.85), P(0.12, 1.72), 0.025, 0.025, 5, false); g.cylinder(P(1.25, 0.85), P(1.25, 1.3), 0.025, 0.025, 5, false); g.cylinder(P(0.05, 1.74), P(1.3, 1.3), 0.03, 0.03, 5); }
}
/** The tower: pointed doorway, three stair slits stepping down, buttresses with little gables, the spire with its green cross. */
function tower(g: Geo, hi: boolean): void {
  for (const f of Face.ring(ringRect(T0, TN, TF, N))) { const c = f.len / 2, front = f.nx > 0.5, south = f.nz > 0.5; const v0 = f.nx < -0.5 ? 4.4 : 0; pierced(g, f, hi, T, rect(0, v0, f.len, TOP), front ? [door(c + 0.15, 1.25, 2.55, { k: 0.85, sill: 0.65, orders: 0, label: 0.16, head: 'oak', tread: 0.32, panes: false }), ...[0, 1, 2].map((i) => win(c - 0.7 + i * 0.72, 0.26, 6.9 - i * 1.15, 8.4 - i * 1.15, { k: 1, bars: 0, label: 0, sill: false, depth: 0.28, glass: CH.amber }))] : south ? [] : [win(c, 0.45, 5.6, 8.2, { k: 0.9, bars: 0, depth: 0.28, glass: CH.amber })]);
    if (f.nx < -0.5) continue; for (const u of south ? [f.len - 0.35] : [0.35, f.len - 0.35]) buttress(g, f, u - 0.35, u + 0.35, 0, [{ y: 3.4, p: 0.8, slope: 0.5 }, { y: 6.2, p: 0.55, slope: 0.6 }, ...(front && u < 1 ? [{ y: TOP - 0.2, p: 0.3, gable: 0.75 }] : [{ y: 8.6, p: 0.3, slope: 0.5 }])], T, hi); if (hi) { if (!front) plinth(g, f, 0, f.len, 0.55, CH.lead, 0.12); g.use(CH.russet); slab(g, f, -0.2, TOP - 0.16, f.len + 0.2, TOP + 0.06, -0.2, 0.2); }
    if (hi && front) { g.use(CH.iron); slab(g, f, c + 0.5, 4.3, c + 0.62, 4.42, 0, 0.3); g.use(CH.amber); slab(g, f, c + 0.42, 3.98, c + 0.7, 4.3, 0.12, 0.4); } }
  const x = (T0 + TF) / 2, z = (TN + N) / 2, y = TOP + 0.04, a = 1.98; g.use(CH.russet); g.quad([x - a, y, z - a], [x - a, y, z + a], [x + a, y, z + a], [x + a, y, z - a]); spire(g, hi, { x, z, a: 1.72, y0: y, y1: 16.3, mat: CH.russet, trim: CH.russet, broach: [a, 1.5] }); cross(g, Face.from(x, z + 1, x, z - 1), 1, 16.2, 0, 1.45, CH.copper, { t: 0.15, celtic: hi });
}

const R = (r: number[]): number[] => ccw(r.map((v, i) => v + (i % 2 ? OZ : OX)));
export const firstLutheran: LandmarkDef = {
  id: 'first-lutheran', name: 'First Evangelical Lutheran Church', x: OX, z: OZ, yaw: 0,
  blurb: 'Built in 1898 for a German-speaking congregation that has been here on Bond Street since the 1850s. Services are still held in German and in English.',
  clear: [R([-10.35, -7.5, -10.35, 5.9, 15, 5.9, 15, -7.5]), R([-19.4, -7.5, -19.4, 5.9, -10.35, 5.9, -10.35, -7.5])], view: lookFrom(506, -1000, 490, -1012),
  build: () => ({
    geo: build(true), far: build(false), solid: [R([B, AN, B, AS, 9.6, AS, F, AS, F, AN]), R([9.6, S, 9.6, 5.6, 13.8, 5.6, 13.8, S]), R(ringRect(T0, TN, TF, N)), R(ringRect(-19.2, -7.2, -9.8, 6.9))],
    lights: [{ pos: [TF + 0.7, 4.1, -4.6], color: [1, 0.78, 0.5], intensity: 9, range: 8 }],
  }),
};
