/**
 * All Saints Church-Community Centre on the corner of Dundas and Sherbourne Streets, 1874 by Richard Cunningham Windeyer: pale brick with red bands, zigzag friezes and striped arches, one long
 * slate roof with pointed dormers, gabled doorways with red doors, and at the east end a square tower with a slender eight-sided turret.
 * Model axes: x east, z south, origin on the ridge. Plan, roofs, tower and turret come from the City's survey, brickwork and openings from photographs (docs/credits/landmarks.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { CH, bands, buttress, coping, door, facet, gabled, oct, octa, pierced, rose, slope, voussoirs, win, zigzag, type Dress, type Hole } from './church-kit.ts';
import { Face, ccw, clean, lookFrom, rect, ringRect, sheet, slab, text } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = 1165, OZ = -951.65;
const T: Dress = { wall: CH.buff, trim: CH.stone, roof: CH.slate, metal: CH.lead }, DARK: Dress = { ...T, wall: CH.dusk }, RED: Dress = { ...T, wall: CH.red };
/** Nave: west front, east end, half width, eave and ridge; the porch before it; aisles; the tower. */
const X0 = -20.2, X1 = 11.8, H = 6.4, EAVE = 7.1, RIDGE = 15.2, PX = -21.6, AN = -9.85, AS = 9.45, TX0 = 10.4, TX1 = 14.9, TZ0 = -8.9, TZ1 = -4, TOP = 17.2;

/** Wall with all that is red on it: courses at these heights and striped arches over the pointed openings. */
function wall(g: Geo, hi: boolean, f: Face, t: Dress, outline: V2[], holes: readonly Hole[], rows: readonly number[], span: (v: number) => readonly [number, number], ring = 0.28): void {
  pierced(g, f, hi, t, outline, holes); if (!hi) { if (t !== RED) bands(g, f, CH.red, rows.filter((_, i) => i % 2 === 0).map((v) => [v, v + 0.26] as const), span, [], 0, 0.02); return; }
  bands(g, f, CH.red, rows.map((v) => [v, v + 0.15] as const), span, holes, ring); for (const q of holes) if (q.is === 'win' && q.k) voussoirs(g, f, q.c, q.w, q.vs, q.k, ring, 5, CH.red, CH.buff); else if (q.is === 'door') voussoirs(g, f, q.c, q.w + q.orders * 0.44, q.vs, q.k, ring + 0.06, 9, CH.buff, CH.red); else if (q.is === 'rose') striped(g, f, q.c, q.v, q.r + 0.02, q.r + q.ring, t === RED);
}
/** Ring of stones in two colours round a round window. */
function striped(g: Geo, f: Face, c: number, v: number, r0: number, r1: number, pale: boolean): void {
  const n = 16; for (let i = 0; i < n; i++) { g.use(pale === (i % 2 === 0) ? CH.buff : CH.red); const P = (r: number, j: number): V3 => f.p(c + Math.cos((j / n) * 2 * Math.PI) * r, v + Math.sin((j / n) * 2 * Math.PI) * r, 0.104); g.quad(P(r0, i), P(r1, i), P(r1, i + 1), P(r0, i + 1)); }
}
/** Brick of another colour up both slopes of a gable, h high measured upright. */
function rake(g: Geo, f: Face, u0: number, eave: number, um: number, ridge: number, u1: number, h: number, mat: number): void { g.use(mat); const d = 0.022; g.quad(f.p(u0, eave - h, d), f.p(um, ridge - h, d), f.p(um, ridge, d), f.p(u0, eave, d)); g.quad(f.p(um, ridge - h, d), f.p(u1, eave - h, d), f.p(u1, eave, d), f.p(um, ridge, d)); }
const pair = (c: number, w: number, v0: number, vs: number, gap: number, k = 0.95): Hole[] => [-1, 1].map((s) => win(c + (s * gap) / 2, w, v0, vs, { k, bars: 2, label: 0, depth: 0.26, glass: CH.amber }));

function build(hi: boolean): Geo {
  const g = new Geo(); west(g, hi); north(g, hi); south(g, hi); east(g, hi); tower(g, hi); behind(g, hi);
  // one roof over the nave, its dormers all louvres
  for (const s of [-1, 1]) { const z = s * (H + 0.1), a: V3 = [X0 - 0.05, EAVE - 0.1, z], b: V3 = [X1, EAVE - 0.1, z], c: V3 = [X1, RIDGE, 0], d: V3 = [X0 - 0.05, RIDGE, 0]; if (s > 0) slope(g, hi, a, b, c, d, CH.slate, { gutter: CH.stone }); else slope(g, hi, b, a, d, c, CH.slate, { gutter: CH.stone });
    const at = (y: number): number => s * (H + 0.1) * (1 - (y - EAVE + 0.1) / (RIDGE - EAVE + 0.1)); for (const x of [-15.5, -8, -0.5, 7]) { const y0 = 9.5, y1 = 12.5, zf = at(y0), zb = at(y1), P = (u: number, y: number, z: number): V3 => [x + u, y, z]; g.use(CH.slate); for (const e of [-1, 1]) facet(g, [x, y0 - 2, zf - s * 3], P(e * 0.85, y0, zf), P(0, y1, zf), P(0, y1, zb)); const f = s > 0 ? Face.from(x - 1, zf, x + 1, zf) : Face.from(x + 1, zf, x - 1, zf); g.use(CH.stone); sheet(g, f, [[0.15, y0], [1.85, y0], [1, y1]], [], 0); g.use(CH.iron); sheet(g, f, [[0.45, y0 + 0.3], [1.55, y0 + 0.3], [1, y1 - 0.65]], [], 0.02); if (!hi) continue; g.use(CH.lead); for (let i = 0; i < 4; i++) { const v = y0 + 0.45 + i * 0.36, h = 0.45 - i * 0.1; g.quad(f.p(1 - h, v, 0.09), f.p(1 + h, v, 0.09), f.p(1 + h * 0.82, v + 0.2, 0.03), f.p(1 - h * 0.82, v + 0.2, 0.03)); } } }
  return clean(g);
}

/** West front on Sherbourne Street: three lancets over the gabled porch with its pair of doors, a low side porch to the south of it. */
function west(g: Geo, hi: boolean): void {
  const f = Face.from(X0, -H, X0, H), c = H, k = (RIDGE - EAVE) / H, span = (v: number): readonly [number, number] => (v <= EAVE ? [0, f.len] : [(v - EAVE + 0.75) / k, f.len - (v - EAVE + 0.75) / k]), low = (u: number): Hole => win(u, 1.15, 2.3, 3.5, { k: 0.75, bars: 2, label: 0, depth: 0.24, glass: CH.amber });
  wall(g, hi, f, T, gabled(0, f.len, 0, EAVE, RIDGE), [win(c, 0.78, 7.9, 11.5, { label: 0, bars: 3, depth: 0.3, glass: CH.blue }), ...[-1, 1].map((s) => win(c + s * 1.4, 0.7, 7.9, 10.7, { label: 0, bars: 3, depth: 0.3, glass: CH.blue })), rose(c, 13.35, 0.4, { spokes: 0, ring: 0.24, glass: CH.dark }), low(1.45), low(f.len - 1.45)], [1.5, 2.6, 3.7, 4.8, 5.7, 8.6, 9.4, 10.2, 11, 11.8], span, 0.34);
  rake(g, f, 0, EAVE, c, RIDGE, f.len, 0.72, CH.red); coping(g, f, -0.1, EAVE - 0.1, c, RIDGE + 0.12, f.len + 0.1, CH.stone, { w: 0.5, t: 0.22 }); if (hi) { zigzag(g, f, 0.65, f.len - 0.65, 6.45, 7.05, 0.62, CH.red); g.use(CH.stone); for (const u of [0, f.len - 0.55]) slab(g, f, u, EAVE - 0.55, u + 0.55, EAVE + 0.05, 0, 0.12); base(g, f, 0, f.len); }
  for (const u of [0.35, f.len - 0.35]) buttress(g, f, u - 0.35, u + 0.35, 0, [{ y: 2, p: 0.55, slope: 0.6 }, { y: 4.7, p: 0.3, slope: 0.6 }], T, hi);
  porch(g, hi, f, Face.from(PX, -3.45, PX, 3.45), H - 3.45, 3.8, 8.1, 1);
  if (hi) { g.use(CH.stone); slab(g, f, 0.95, 4.75, 2.05, 6.05, 0, 0.05); g.use(CH.iron); text(g, f, 'All', 1.5, 5.62, 0.24, { center: true, d: 0.06, weight: 0.14, sx: 0.8 }); text(g, f, 'Saints', 1.5, 5.2, 0.24, { center: true, d: 0.06, weight: 0.14, sx: 0.7 }); }
  // the side porch
  const p = Face.from(-21.4, H, -21.4, 10.2), m = 2.1, d: Hole = door(m, 1.15, 2.35, { k: 0.72, sill: 0.31, orders: 0, label: 0, head: 'oak', door: CH.plum, panes: false }); wall(g, hi, p, T, [[0, 0], [p.len, 0], [p.len, 4.4], [m + 1, 4.4], [m, 5.7], [m - 1, 4.4], [0, 4.4]], [win(0.65, 0.42, 1.8, 2.7, { label: 0, bars: 0, depth: 0.22, glass: CH.amber }), d], [1.2, 2.1, 3, 3.9], () => [0, p.len], 0.22); coping(g, p, m - 1.1, 4.3, m, 5.8, m + 1.1, CH.stone, { w: 0.4, t: 0.18, caps: false }); g.use(CH.slate); for (const s of [-1, 1]) facet(g, null, p.p(m + s, 4.4, 0), p.p(m, 5.7, 0), p.p(m, 5.7, -1.3), p.p(m + s, 4.4, -1.3)); g.use(CH.buff); g.face3(p.p(m + 1, 4.4, -1.3), p.p(m - 1, 4.4, -1.3), p.p(m, 5.7, -1.3));
  const q = Face.from(-21.4, 10.2, -15.8, 10.2); wall(g, hi, q, T, rect(0, 0, q.len, 4.4), pair(2.8, 0.45, 1.8, 2.9, 0.8), [1.2, 2.1, 3, 3.9], () => [0, q.len], 0.2); g.use(CH.buff); sheet(g, Face.from(-15.8, 10.2, -15.8, H), rect(0, 0, 10.2 - H, 4.4)); sheet(g, Face.from(X0, H, -21.4, H), rect(0, 0, 1.2, 4.4)); g.use(CH.lead); g.quad([-21.4, 4.38, H], [-21.4, 4.38, 10.2], [-15.8, 4.38, 10.2], [-15.8, 4.38, H]); if (hi) for (const e of [p, q]) { g.use(CH.stone); if (e === q) slab(g, e, 0, 4.3, e.len, 4.5, -0.2, 0.08); base(g, e, 0, e === p ? 1.2 : e.len); }
}
/** Foot of the wall in darker stone. */
const base = (g: Geo, f: Face, u0: number, u1: number): void => { g.use(CH.soot); slab(g, f, u0, 0, u1, 0.5, 0, 0.07); };
/** Gabled doorway of red brick edged with pale: two pointed doors under a round window. `f` is the wall behind, u where the porch's own face begins on it. */
function porch(g: Geo, hi: boolean, f: Face, q: Face, u: number, eave: number, tip: number, big: number): void {
  const c = q.len / 2, w = 1.12 * big, k = (tip - eave) / c, D = (s: number): Hole => door(c + s * 1.0 * big, w, 2.7 * big, { k: 0.9, sill: 0.45, orders: big === 1 ? 1 : 0, label: 0, head: 'oak', door: big === 1 ? CH.scarlet : CH.oak, panes: false }), ds = [D(-1), D(1)];
  wall(g, hi, q, RED, gabled(0, q.len, 0, eave, tip), [...ds, rose(c, (big === 1 ? 5.3 : 4.75), 0.68 * big, { spokes: 0, ring: 0.3 * big, depth: 0.2, glass: CH.blue })], [], () => [0, 0], 0.3 * big); rake(g, q, 0, eave, c, tip, q.len, 0.85 * big, CH.buff); coping(g, q, -0.12, eave - 0.14 * k, c, tip + 0.12, q.len + 0.12, CH.stone, { w: 0.42, t: 0.18 }); const o = (q.o[0] - f.o[0]) * f.nx + (q.o[2] - f.o[2]) * f.nz;
  for (const [a, s] of [[u, -1], [u + q.len, 1]] as const) { const z = Face.from(...(s < 0 ? [f.p(a, 0, 0), f.p(a, 0, o)] : [f.p(a, 0, o), f.p(a, 0, 0)]).flatMap((p) => [p[0], p[2]]) as [number, number, number, number]); pierced(g, z, hi, T, rect(0, 0, z.len, eave), z.len > 1.2 ? [win(z.len / 2, 0.36, 1.7, 2.7, { label: 0, bars: 0, depth: 0.2, glass: CH.amber })] : []); g.use(CH.slate); facet(g, null, f.p(a + s * 0.08, eave - 0.08 * k, 0), f.p(a + s * 0.08, eave - 0.08 * k, o - 0.02), f.p(u + c, tip, o - 0.02), f.p(u + c, tip, 0)); }
  if (hi) { base(g, q, 0, c - 1.95 * big); base(g, q, c + 1.95 * big, q.len); g.use(CH.iron); slab(g, q, c - 0.16, 4.02 * big, c + 0.16, 4.2 * big, 0, 0.22); }
}
/** Dundas Street: four bays of paired lancets between buttresses, then the low aisle with its own doorway. */
function north(g: Geo, hi: boolean): void {
  const f = Face.from(-5.1, -H, X0, -H), n = 4, bay = f.len / n, holes = Array.from({ length: n }, (_, i) => pair((i + 0.5) * bay, 0.74, 1.8, 4.9, 1.28)).flat(); wall(g, hi, f, T, rect(0, 0, f.len, EAVE), holes, [1.35, 2.5, 3.4, 4.3], () => [0, f.len]); for (let i = 1; i <= n; i++) buttress(g, f, i * bay - (i === n ? 0.6 : 0.3), i * bay + (i === n ? 0 : 0.3), 0, [{ y: 1.8, p: 0.65, slope: 0.6 }, { y: 4.7, p: 0.35, slope: 0.9 }], { ...T, trim: CH.red }, hi); if (hi) { bands(g, f, CH.red, [[6.45, 6.95]], () => [0, f.len]); base(g, f, 0, f.len); }
  const a = Face.from(TX0, AN, -5.1, AN), pc = 7.6; wall(g, hi, a, T, rect(0, 0, a.len, 5.1), [...pair(2.3, 0.5, 1.7, 3.2, 0.85), ...pair(12.6, 0.5, 1.7, 3.2, 0.85)], [1.3, 2.2, 3.1, 4.6], () => [0, a.len], 0.22); porch(g, hi, a, Face.from(TX0 - pc + 2.1, AN - 0.7, TX0 - pc - 2.1, AN - 0.7), pc - 2.1, 3.3, 7.4, 0.8); for (const u of [0.3, a.len - 0.3]) buttress(g, a, u - 0.3, u + 0.3, 0, [{ y: 1.7, p: 0.5, slope: 0.5 }, { y: 3.2, p: 0.28, slope: 0.6 }], { ...T, trim: CH.red }, hi); if (hi) { base(g, a, 0, 5.4); base(g, a, 9.8, a.len); }
  const e = Face.from(-5.1, AN, -5.1, -H); wall(g, hi, e, T, [[0, 0], [e.len, 0], [e.len, 7.1], [0, 5.1]], pair(1.75, 0.5, 1.7, 3.3, 0.85), [1.3, 2.2, 3.1, 4.4], () => [0, e.len], 0.22); lean(g, hi, -5.1, TX0, AN, 5.1, 7.1, -H); g.use(CH.buff); facet(g, [0, 3, -8], [TX0, 0, AN], [TX0, 0, -H], [TX0, 7.1, -H], [TX0, 5.1, AN]);
}
/** Lean-to roof from the wall at z (height y0) up to the nave (y1), with a coping along both ends. */
function lean(g: Geo, hi: boolean, a: number, b: number, z: number, y0: number, y1: number, zn: number): void {
  const s = Math.sign(z), A: V3 = [a, y0, z + s * 0.1], B: V3 = [b, y0, z + s * 0.1], C: V3 = [b, y1, zn], D: V3 = [a, y1, zn]; if (s > 0) slope(g, hi, A, B, C, D, CH.slate, { gutter: CH.stone }); else slope(g, hi, B, A, D, C, CH.slate, { gutter: CH.stone }); if (!hi) return; g.use(CH.stone); g.quad(...(s < 0 ? [[a - 0.12, y0 + 0.16, z - 0.12], [a - 0.12, y1 + 0.16, zn], [a + 0.3, y1 + 0.16, zn], [a + 0.3, y0 + 0.16, z - 0.12]] : [[a + 0.3, y0 + 0.16, z + 0.12], [a + 0.3, y1 + 0.16, zn], [a - 0.12, y1 + 0.16, zn], [a - 0.12, y0 + 0.16, z + 0.12]]) as [V3, V3, V3, V3]); g.quad([a - 0.12, y0 - 0.08, z + s * 0.12], [a - 0.12, y0 + 0.16, z + s * 0.12], [a - 0.12, y1 + 0.16, zn], [a - 0.12, y1 - 0.08, zn]); g.quad([a - 0.12, y0 - 0.08, z + s * 0.12], [a - 0.12, y1 - 0.08, zn], [a - 0.12, y1 + 0.16, zn], [a - 0.12, y0 + 0.16, z + s * 0.12]);
}
/** The side to the yard; no photograph: its bays repeat those of the north. */
function south(g: Geo, hi: boolean): void {
  const f = Face.from(-15.8, H, -5.1, H); wall(g, hi, f, T, rect(0, 0, f.len, EAVE), [0, 1, 2].flatMap((i) => pair((i + 0.5) * (f.len / 3), 0.74, 1.8, 4.9, 1.28)), [1.35, 2.5, 3.4, 4.3], () => [0, f.len]); sheet(g.use(CH.buff), Face.from(X0, H, -15.8, H), rect(0, 4.3, 4.4, EAVE)); if (hi) base(g, f, 0, f.len);
  const a = Face.from(-5.1, AS, X1, AS); wall(g, hi, a, T, rect(0, 0, a.len, 4.6), [0, 1, 2, 3].flatMap((i) => pair((i + 0.5) * (a.len / 4), 0.5, 1.6, 2.9, 0.85)), [1.2, 2.1, 3], () => [0, a.len], 0.22); if (hi) base(g, a, 0, a.len); const e = Face.from(-5.1, H, -5.1, AS); wall(g, hi, e, T, [[0, 0], [e.len, 0], [e.len, 4.6], [0, 7.1]], [], [1.2, 2.1, 3], () => [0, e.len]); lean(g, hi, -5.1, X1, AS, 4.6, 7.1, H); g.use(CH.buff); facet(g, [0, 3, AS], [X1, 0, H], [X1, 0, AS], [X1, 4.6, AS], [X1, 7.1, H]);
}
/** East gable of the nave, the lower chancel and the flat-roofed rooms beside it. */
function east(g: Geo, hi: boolean): void {
  const e = Face.from(X1, H, X1, -H); g.use(CH.buff); sheet(g, e, gabled(0, e.len, 0, EAVE, RIDGE)); coping(g, e, -0.1, EAVE - 0.1, H, RIDGE + 0.12, e.len + 0.1, CH.stone, { w: 0.5, t: 0.22 }); const x = 20.1, zs = 3.9, zn = -4; for (const s of [-1, 1]) { const z = s > 0 ? zs : zn, f = s > 0 ? Face.from(X1, z, x, z) : Face.from(x, z, X1, z); wall(g, hi, f, T, rect(0, 0, f.len, 7.2), s > 0 ? [win(7, 0.6, 5.7, 6.2, { k: 0.8, label: 0, bars: 0, glass: CH.amber })] : [], [6.6], () => [0, f.len]); const a: V3 = [X1, 7.15, z + s * 0.1], b: V3 = [x, 7.15, z + s * 0.1], c: V3 = [x, 12.2, -0.05], d: V3 = [X1, 12.2, -0.05]; if (s > 0) slope(g, hi, a, b, c, d, CH.slate, { gutter: CH.stone }); else slope(g, hi, b, a, d, c, CH.slate, { gutter: CH.stone }); }
  const f = Face.from(x, zs, x, zn); wall(g, hi, f, T, gabled(0, f.len, 0, 7.2, 12.2), [win(f.len / 2, 2.4, 5, 7.6, { lights: 3, label: 0, k: 0.95, glass: CH.blue })], [4.4, 5.4, 6.4, 7.4], (v) => (v <= 7.2 ? [0, f.len] : [(v - 7.2) * 0.8, f.len - (v - 7.2) * 0.8]), 0.36); coping(g, f, -0.1, 7.1, f.len / 2, 12.3, f.len + 0.1, CH.stone, { w: 0.45, t: 0.2 });
  for (const [x0, z0, x1, z1, h] of [[TX1, -9, 20.05, zn, 4.4], [X1, zs, 17, 7.7, 5.4], [x, -5.4, 24.5, 1.2, 3.8]] as const) { for (const q of Face.ring(ringRect(x0, z0, x1, z1))) { const out = q.nz < -0.5 || (q.nx > 0.5 && h > 4) || (q.nz > 0.5 && h > 5); wall(g, hi, q, T, rect(0, 0, q.len, h), out && q.len > 3 ? pair(q.len / 2, 0.5, 1.7, 2.9, 0.85) : [], out ? [1.3, 2.2, 3.1] : [], () => [0, q.len], 0.2); if (hi && out) { base(g, q, 0, q.len); g.use(CH.stone); slab(g, q, 0, h - 0.12, q.len, h + 0.1, -0.2, 0.08); } } g.use(CH.lead); g.quad([x0, h, z0], [x0, h, z1], [x1, h, z1], [x1, h, z0]); }
}
/** The tower, its brick much darker: diamonds under a flat cap, a turret on the north-east corner with slate, white louvres and a spire ribbed with copper. */
function tower(g: Geo, hi: boolean): void {
  for (const f of Face.ring(ringRect(TX0, TZ0, TX1, TZ1))) { const n = f.nz < -0.5, w = f.nx < -0.5, v0 = n || f.nx > 0.5 ? 0 : 5, c = f.len / 2; pierced(g, f, hi, DARK, rect(0, v0, f.len, TOP), w ? [...pair(c, 0.5, 12, 13.1, 0.62)] : n ? [win(c + 0.6, 0.5, 11.9, 13.4, { k: 0, label: 0, bars: 1, glass: CH.amber }), ...pair(c + 0.6, 0.42, 7.2, 9.2, 0.62), ...pair(c + 0.6, 0.42, 2, 4, 0.62)] : [...pair(c, 0.5, 12, 13.1, 0.62)]);
    if (hi) { zigzag(g, f, 0, f.len, 15.3, 16.1, 0.55, CH.red, { cross: true }); g.use(CH.red); slab(g, f, 0, 16.5, f.len, 16.8, 0, 0.12); if (!n) slab(g, f, c - 0.85, 13.75, c + 0.85, 13.95, 0, 0.09); else for (const [a, b] of [[9.2, 0.42], [4, 0.42]] as const) for (const s of [-1, 1]) voussoirs(g, f, c + 0.6 + s * 0.31, b, a, 0.95, 0.2, 4, CH.red, CH.dusk); if (!v0) base(g, f, 0, f.len); } g.use(CH.dusk); slab(g, f, -0.2, TOP - 0.25, f.len + 0.2, TOP + 0.05, -0.3, 0.2, 'lr'); }
  const a = 0.2, y = TOP + 0.04, m = 0.7, P: V3[] = [[TX0 - a, y, TZ0 - a], [TX0 - a, y, TZ1 + a], [TX1 + a, y, TZ1 + a], [TX1 + a, y, TZ0 - a]], cx = (TX0 + TX1) / 2, cz = (TZ0 + TZ1) / 2, Q: V3[] = [[cx - m, 18.7, cz - m], [cx - m, 18.7, cz + m], [cx + m, 18.7, cz + m], [cx + m, 18.7, cz - m]]; g.use(CH.slate); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; facet(g, null, P[i]!, P[j]!, Q[j]!, Q[i]!); } facet(g, null, Q[0]!, Q[1]!, Q[2]!, Q[3]!);
  const x = 14.5, z = -8.45; g.use(CH.dusk); oct(g, x, z, [[1.3, 0], [1.3, 17.3]]); g.use(CH.stone); oct(g, x, z, [[1.3, 17.15], [1.42, 17.25], [1.42, 17.45], [1.2, 17.5]]); g.use(CH.slate); oct(g, x, z, [[1.25, 17.4], [0.95, 19.6]]); g.use(CH.stone); oct(g, x, z, [[1.02, 19.5], [1.02, 19.7], [0.9, 19.72], [0.9, 21.3], [1.15, 21.42], [1.2, 21.6]]); g.use(CH.slate); oct(g, x, z, [[1.22, 21.55], [0.02, 26.8]]); if (hi) { const ring = ccw(octa(x, z, 1.3, 0).flatMap((p) => [p[0], p[2]])); for (const f of Face.ring(ring)) zigzag(g, f, 0, f.len, 15.3, 16.1, 0.54, CH.red, { cross: true }); }
  const lo = ccw(octa(x, z, 0.9, 0).flatMap((p) => [p[0], p[2]])); for (const f of Face.ring(lo)) { const c = f.len / 2; g.use(CH.iron); sheet(g, f, [[c - 0.2, 19.95], [c + 0.2, 19.95], [c + 0.2, 20.7], [c, 21.1], [c - 0.2, 20.7]], [], 0.012); }
  if (!hi) return; for (const [r0, y0, r1, y1] of [[1.24, 21.55, 0.02, 26.8], [1.27, 17.4, 0.97, 19.55]] as const) { const A = octa(x, z, r0, y0), B = octa(x, z, r1, y1); g.use(CH.russet); for (let i = 0; i < 8; i++) { const p = A[i]!, q = B[i]!, l = Math.hypot(p[0] - x, p[2] - z), nx = (p[0] - x) / l, nz = (p[2] - z) / l, e = 0.07, O = (s: number, t: number, v: V3): V3 => [v[0] - nz * s + nx * t, v[1], v[2] + nx * s + nz * t]; facet(g, [x, y0, z], O(-e, 0, p), O(0, 0.05, p), O(0, 0.05, q), O(-e * 0.3, 0, q)); facet(g, [x, y0, z], O(0, 0.05, p), O(e, 0, p), O(e * 0.3, 0, q), O(0, 0.05, q)); } }
  g.use(CH.iron); g.cylinder([x, 26.6, z], [x, 28.5, z], 0.04, 0.025, 5, false); g.ellipsoid([x, 27, z], [0.13, 0.16, 0.13], 6, 4); slab(g, Face.from(x + 0.35, z, x - 0.35, z), 0, 27.85, 0.7, 27.92, -0.03, 0.03);
}
/** The plain brick block of our own time behind the church: in the photographs only a corner of it shows, its windows are a guess. */
function behind(g: Geo, hi: boolean): void {
  const R = [24.5, -1.4, 20.8, 0.8, 20.8, 5.4, 17, 5.4, 17, 7.7, 11.8, 7.7, 11.9, 27.1, 31.9, 27.1, 31.8, 5.7, 24.6, 5.8], h = 17.2; for (const f of Face.ring(ccw(R))) { const n = Math.floor(f.len / 3.3), holes: Hole[] = []; if (f.len > 9) for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) holes.push(win(f.len / 2 + (i - (n - 1) / 2) * 3.2, 1.5, 1.1 + j * 2.8, 2.5 + j * 2.8, { k: 0, bars: 0, label: 0, sill: false, depth: 0.12, glass: CH.amber })); pierced(g, f, false, T, rect(0, 0, f.len, h), hi ? holes : []); g.use(CH.stone); slab(g, f, 0, h - 0.2, f.len, h + 0.25, -0.25, 0.04, 'lr'); g.quad(f.p(f.len, h, -0.25), f.p(0, h, -0.25), f.p(0, h + 0.25, -0.25), f.p(f.len, h + 0.25, -0.25)); }
  g.use(CH.lead); g.cap(ccw(R), h); for (const [x0, z0, x1, z1] of [[17.3, 24.4, 21.6, 27.1], [22.8, -1.1, 25.3, 3.6]] as const) { g.use(CH.buff); if (x0 < 20) for (const f of Face.ring(ringRect(x0, z0, x1, z1))) sheet(g, f, rect(0, h, f.len, 18.4)); g.use(CH.lead); if (x0 < 20) g.quad([x0, 18.4, z0], [x0, 18.4, z1], [x1, 18.4, z1], [x1, 18.4, z0]); }
}

const W = (r: number[]): number[] => ccw(r.map((v, i) => v + (i % 2 ? OZ : OX)));
export const allSaints: LandmarkDef = {
  id: 'all-saints', name: 'All Saints Church-Community Centre', x: OX, z: OZ, yaw: 0,
  blurb: 'Pointed Gothic in two colours of brick, built in 1874 by Richard Cunningham Windeyer. The parish has kept an open door and a drop-in for its neighbours on this corner since the 1960s.',
  clear: [W([-21.8, -10, -21.8, 10.4, 11.85, 10.4, 11.85, 27.3, 32.1, 27.3, 32.1, 5.75, 24.55, 5.75, 24.55, -5.45, 20.15, -5.45, 20.15, -9.1, 15.1, -10])], view: lookFrom(1124, -978, 1160, -952),
  build: () => ({
    geo: build(true), far: build(false),
    solid: [W([X0, -H, X0, H, X1, H, X1, -H]), W([PX, -3.45, PX, 3.45, X0, 3.45, X0, -3.45]), W([-21.4, H, -21.4, 10.2, -15.8, 10.2, -15.8, H]), W(ringRect(-5.1, AN, TX0, -H)), W(ringRect(0.7, AN - 0.7, 4.9, AN)), W(ringRect(-5.1, H, X1, AS)), W(ringRect(TX0, -9.4, 15.6, TZ1)), W(ringRect(X1, -9, 20.1, 7.7)), W([24.5, -5.4, 20.1, -5.4, 20.1, 7.7, 11.8, 7.7, 11.9, 27.1, 31.9, 27.1, 31.8, 5.7, 24.6, 5.8])],
    lights: [{ pos: [PX - 0.6, 4, 0], color: [1, 0.78, 0.5], intensity: 13, range: 9 }, { pos: [2.8, 3.4, AN - 1.3], color: [1, 0.78, 0.5], intensity: 9, range: 8 }],
  }),
};
