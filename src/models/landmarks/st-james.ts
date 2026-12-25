/**
 * Cathedral Church of St. James, 1853 (spire 1874): buff-brick English Gothic with sandstone trim. South tower with stepped,
 * gabled angle buttresses, clock gables and an octagonal copper spire; low aisles, clerestory, turreted side porches.
 * Model axes: x east, z south, origin on the ridge line. Heights come from the city survey and photographs.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { oakDoor } from './door-kit.ts';
import { D2R, Face, beam, ccw, clean, doors, hands, lerp, lookFrom, rect, reveal, ringRect, sheet, shift, slab, steps, v3 } from './kit.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = 653.7, OZ = -205;
const BRICK = defineMaterial('lm.sj.brick', { color: [0.6, 0.545, 0.445], rough: 0.9, tex: 'brick_buff' });
const STONE = defineMaterial('lm.sj.stone', { color: [0.5, 0.45, 0.385], rough: 0.88, tex: 'limestone' });
const DARK = defineMaterial('lm.sj.stone.dark', { color: [0.34, 0.31, 0.27], rough: 0.9, tex: 'limestone' });
const COPPER = defineMaterial('lm.sj.copper', { color: [0.47, 0.6, 0.53], rough: 0.65, tex: 'copper_patina' });
const SEAM = defineMaterial('lm.sj.copper.seam', { color: [0.33, 0.45, 0.39], rough: 0.7 });
const SLATE = defineMaterial('lm.sj.slate', { color: [0.2, 0.21, 0.21], rough: 0.7 });
const LOUVRE = defineMaterial('lm.sj.louvre', { color: [0.13, 0.12, 0.11], rough: 0.8 });
const VOID = defineMaterial('lm.sj.void', { color: [0.02, 0.02, 0.022], rough: 0.95, noSnow: true });
const OAK = defineMaterial('lm.sj.oak', { color: [0.2, 0.115, 0.075], rough: 0.6 });
const IRON = defineMaterial('lm.sj.iron', { color: [0.06, 0.06, 0.065], rough: 0.5, metal: 0.5 });
const DIAL = defineMaterial('lm.sj.dial', { color: [0.88, 0.88, 0.85], rough: 0.45, emissive: [1, 0.95, 0.84], emit: 1.4, channel: Emit.Night, noSnow: true });
const stained = (n: string, e: V3) => defineMaterial(`lm.sj.glass.${n}`, { color: [0.075, 0.085, 0.105], rough: 0.16, glass: true, noSnow: true, emissive: e, emit: 0.55, channel: Emit.Interior });
const STAINED = [stained('amber', [1, 0.62, 0.3]), stained('rose', [0.95, 0.38, 0.32]), stained('blue', [0.4, 0.55, 1])];

/** Tower: centre line, half width of the shaft, width of its buttresses. */
const TZ = 20.05, B = 3.45, BW = 1.25;
/** Heights: aisle eave, foot and eave of the clerestory, ridge. */
const AISLE = 9.6, CLER = 12.2, EAVE = 17, RIDGE = 22.8, NAVE = 7.65, AX = 13;

// ---- pointed openings ----------------------------------------------------------------------------------------------------------
/** Lancet: sill v0, springing vs, arcs struck with k times the width. */
const lancet = (c: number, w: number, v0: number, vs: number, k = 1, n = 4): V2[] => {
  const a = c - w / 2, b = c + w / 2, r = k * w, p = Math.acos((r - w / 2) / r), out: V2[] = [[a, v0], [b, v0]];
  for (let i = 0; i <= n; i++) out.push([b - r + r * Math.cos((p * i) / n), vs + r * Math.sin((p * i) / n)]);
  for (let i = n - 1; i >= 0; i--) out.push([a + r - r * Math.cos((p * i) / n), vs + r * Math.sin((p * i) / n)]);
  return out;
};
/** Arch moulding between two offsets of a lancet head, standing proud from d0 to d. */
function hood(g: Geo, f: Face, c: number, w: number, vs: number, k: number, o0: number, o1: number, d: number, d0 = 0, n = 4): void {
  const r = k * w, P = (s: number, o: number, t: number): V2 => { const a = Math.acos((r - w / 2) / (r + o)) * t, x = (r + o) * Math.cos(a) - r; return [c + s * (w / 2 + x), vs + (r + o) * Math.sin(a)]; };
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const [i0, i1, e0, e1] = [P(s, o0, i / n), P(s, o0, (i + 1) / n), P(s, o1, i / n), P(s, o1, (i + 1) / n)], q = (p: V2, z: number) => f.p(p[0], p[1], z);
    if (s > 0) { g.quad(q(i0, d), q(e0, d), q(e1, d), q(i1, d)); g.quad(q(e0, d), q(e0, d0), q(e1, d0), q(e1, d)); } else { g.quad(q(e0, d), q(i0, d), q(i1, d), q(e1, d)); g.quad(q(e0, d0), q(e0, d), q(e1, d), q(e1, d0)); }
  }
}
/** Glazed lancet in a hole already cut: stone splay, stained glass, saddle bars, label moulding. */
function light(g: Geo, f: Face, c: number, w: number, v0: number, vs: number, glass: number, hi: boolean, o: { k?: number; depth?: number; label?: number; bars?: number } = {}): void {
  const { k = 1, depth = 0.3, label = 0.16, bars = 2 } = o, loop = lancet(c, w, v0, vs, k, hi ? 4 : 2); if (!hi) { g.use(glass); sheet(g, f, loop, [], 0.12); return; }
  g.use(STONE); reveal(g, f, loop, 0, -depth); g.use(glass); sheet(g, f, loop, [], -depth); g.use(IRON); for (let i = 1; i <= bars; i++) { const v = lerp(v0, vs, i / (bars + 0.4)); g.quad(f.p(c - w / 2, v, 0.02 - depth), f.p(c + w / 2, v, 0.02 - depth), f.p(c + w / 2, v + 0.05, 0.02 - depth), f.p(c - w / 2, v + 0.05, 0.02 - depth)); }
  if (label) { g.use(STONE); hood(g, f, c, w, vs, k, 0.01, label, 0.07); }
}
/** Wide traceried window: lights with their own heads and a circle in the point. */
function great(g: Geo, f: Face, c: number, w: number, v0: number, vs: number, lights: number, glass: number, hi: boolean): void {
  light(g, f, c, w, v0, vs, glass, hi, { depth: 0.5, label: 0.3, bars: 0 }); if (!hi) return; const q = f.sub(0, f.len, 0, -0.5), lw = w / lights; g.use(STONE); hood(g, f, c, w, vs, 1, 0.42, 0.56, 0.12);
  for (let i = 1; i < lights; i++) slab(g, q, c - w / 2 + i * lw - 0.06, v0, c - w / 2 + i * lw + 0.06, vs + 0.1, 0, 0.14, 'tb'); for (let i = 0; i < lights; i++) hood(g, q, c - w / 2 + (i + 0.5) * lw, lw * 0.9, vs - lw * 0.35, 1, 0, 0.09, 0.12, 0, 3);
  const m: V2 = [c, vs + w * 0.36], r = w * 0.2; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2, P = (t: number, s: number) => q.p(m[0] + Math.cos(t) * s, m[1] + Math.sin(t) * s, 0.12); g.quad(P(a, r), P(b, r), P(b, r - 0.1), P(a, r - 0.1)); }
  slab(g, f, c - w / 2 - 0.2, v0 - 0.22, c + w / 2 + 0.2, v0, -0.4, 0.12);
}
/** Three stepped lancets under one relieving arch. */
const triple = (c: number, v0: number, vs: number, w: number, s: number): [number, number, number, number][] => [[c - s, w, v0, vs - 0.75], [c, w, v0, vs], [c + s, w, v0, vs - 0.75]];

// ---- masonry details -----------------------------------------------------------------------------------------------------------
const C8 = Math.cos(22.5 * D2R), octa = (x: number, z: number, a: number, y: number): V3[] => Array.from({ length: 8 }, (_, i) => { const t = (22.5 + 45 * i) * D2R; return [x + (Math.cos(t) * a) / C8, y, z - (Math.sin(t) * a) / C8]; });
/** Eight-sided shaft with sharp arrises; profile of [apothem, y], going up. */
function oct(g: Geo, x: number, z: number, p: V2[]): void { for (let j = 0; j + 1 < p.length; j++) { if (p[j]![0] === p[j + 1]![0] && p[j]![1] === p[j + 1]![1]) continue; const a = octa(x, z, p[j]![0], p[j]![1]), b = octa(x, z, p[j + 1]![0], p[j + 1]![1]); for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; g.quad(a[i]!, a[k]!, b[k]!, b[i]!); } } }
/** Facets whose winding is chosen so that they look away from `from` (or upwards). */
function facet(g: Geo, from: V3 | null, ...p: V3[]): void { const n = v3.cross(v3.sub(p[1]!, p[0]!), v3.sub(p[2]!, p[0]!)), ok = from ? v3.dot(n, v3.sub(p[0]!, from)) > 0 : n[1] > 0, q = ok ? p : [...p].reverse(); if (q.length === 3) g.face3(q[0]!, q[1]!, q[2]!); else g.quad(q[0]!, q[1]!, q[2]!, q[3]!); }
/** Little gable on a face: front triangle and two stone slopes running back to depth d1. */
function gablet(g: Geo, f: Face, u0: number, u1: number, v: number, rise: number, d: number, d1: number, front: number, hi: boolean, o = 0.1): void {
  const m = (u0 + u1) / 2; g.use(front); g.face3(f.p(u0, v, d), f.p(u1, v, d), f.p(m, v + rise, d)); g.use(STONE); const e = d + 0.1, lo = v - (o * rise) / (m - u0);
  g.quad(f.p(u0 - o, lo + 0.1, d1), f.p(u0 - o, lo + 0.1, e), f.p(m, v + rise + 0.12, e), f.p(m, v + rise + 0.12, d1)); g.quad(f.p(u1 + o, lo + 0.1, e), f.p(u1 + o, lo + 0.1, d1), f.p(m, v + rise + 0.12, d1), f.p(m, v + rise + 0.12, e));
  if (hi) { const t = 0.2; g.quad(f.p(u0 - o, lo - t, e), f.p(m, v + rise + 0.12 - t * 1.5, e), f.p(m, v + rise + 0.12, e), f.p(u0 - o, lo + 0.1, e)); g.quad(f.p(m, v + rise + 0.12 - t * 1.5, e), f.p(u1 + o, lo - t, e), f.p(u1 + o, lo + 0.1, e), f.p(m, v + rise + 0.12, e)); }
}
interface Stage { y: number; p: number; gable?: number; slope?: number }
/** Stepped buttress on a face; every stage ends in a stone gable or a weathered slope. */
function buttress(g: Geo, f: Face, u0: number, u1: number, y0: number, st: Stage[], hi: boolean): void {
  let v = y0; st.forEach((s, i) => {
    const q = st[i + 1]?.p ?? 0; g.use(BRICK); slab(g, f, u0, v, u1, s.y, 0, s.p, 'tb'); v = s.y;
    if (s.gable) gablet(g, f, u0, u1, s.y, s.gable, s.p, q - 0.05, BRICK, hi);
    else if (s.slope) { g.use(STONE); const h = s.y + s.slope; if (hi) slab(g, f, u0 - 0.07, s.y - 0.24, u1 + 0.07, s.y, 0, s.p + 0.09); g.quad(f.p(u0, s.y, s.p), f.p(u1, s.y, s.p), f.p(u1, h, q), f.p(u0, h, q)); g.face3(f.p(u0, s.y, q), f.p(u0, s.y, s.p), f.p(u0, h, q)); g.face3(f.p(u1, s.y, s.p), f.p(u1, s.y, q), f.p(u1, h, q)); }
  });
}
const knob = (g: Geo, x: number, z: number, y: number, s: number): void => { g.lathe(x, z, [[0.08 * s, y - 0.1 * s], [0.21 * s, y + 0.38 * s], [0.07 * s, y + 0.6 * s], [0.15 * s, y + 0.8 * s], [0, y + s]], 5); };
/** Free-standing octagonal turret with gablets, collar and a ringed stone cone. `top` = tip of the cone. */
function turret(g: Geo, hi: boolean, x: number, z: number, r: number, top: number): void {
  const a = top - 13.4, b = top - 7.9, c = top - 6.4, e = top - 3.7, s = r * 0.72, t = r * 0.54; g.use(BRICK);
  if (!hi) { g.cylinder([x, 0, z], [x, a + 0.4, z], r, r, 5, false); g.cylinder([x, a + 0.4, z], [x, e, z], s, t, 5, false); g.cylinder([x, e, z], [x, top, z], t * 1.3, 0, 5, false); return; }
  g.use(STONE); oct(g, x, z, [[r + 0.24, 0.05], [r + 0.24, 1.2], [r + 0.02, 1.5]]); g.use(BRICK); oct(g, x, z, [[r, 1.4], [r, a - 0.3]]); g.use(STONE); oct(g, x, z, [[r, a - 0.3], [r + 0.13, a - 0.22], [r + 0.13, a - 0.02], [s, a + 0.75]]); g.use(BRICK); oct(g, x, z, [[s, a + 0.7], [s, b]]);
  g.use(STONE); const O = octa(x, z, s + 0.03, 0); for (let i = 0; i < 8; i++) { const p = O[i]!, q = O[(i + 1) % 8]!, f = Face.from(p[0], p[2], q[0], q[2]); g.cylinder([p[0], a + 0.6, p[2]], [p[0], b, p[2]], 0.08, 0.08, 4, false); if (i % 2 === 0) gablet(g, f, 0, f.len, b - 0.05, 1.05, 0.05, -0.3, STONE, false, 0.04); else { g.face3(f.p(0, b, 0), f.p(f.len, b, 0), f.p(f.len / 2, b + 0.9, -0.12)); } }
  oct(g, x, z, [[s, b], [t, c - 0.35], [t, e], [t, e], [t * 1.36, e + 0.14], [t * 1.36, e + 0.34], [t * 0.84, e + 1.3], [t * 0.92, e + 1.36], [t * 0.48, e + 2.6], [t * 0.55, e + 2.66], [0.08, top - 0.35]]); g.use(DARK); knob(g, x, z, top - 0.4, 1.15);
}
/** Square pinnacle on a buttress. */
function pinnacle(g: Geo, hi: boolean, x: number, z: number, h: number, y0: number, y1: number, tip: number): void {
  if (!hi) { g.use(STONE); g.cylinder([x, y0, z], [x, y1 + h, z], h, h, 4, false); g.cylinder([x, y1 + h, z], [x, tip, z], h, 0, 4, false); return; }
  g.use(STONE); const R = Face.ring(ringRect(x - h, z - h, x + h, z + h)); for (const f of R) { slab(g, f, 0, y0, f.len, y1, -h, 0, 'lrtb'); gablet(g, f, 0, f.len, y1, h * 2.1, 0.03, -h, STONE, false, 0.05); }
  const k = h * 0.78, q: V3[] = [[x - k, y1 + h, z - k], [x - k, y1 + h, z + k], [x + k, y1 + h, z + k], [x + k, y1 + h, z - k]]; for (let i = 0; i < 4; i++) g.face3(q[i]!, q[(i + 1) % 4]!, [x, tip - 0.3, z]); if (hi) { g.use(DARK); knob(g, x, z, tip - 0.62, 0.8); }
}
/** Row of corbels under an eave. */
function corbels(g: Geo, f: Face, u0: number, u1: number, v: number, step: number, d = 0.16): void { g.use(STONE); const n = Math.round((u1 - u0) / step); for (let i = 0; i < n; i++) { const c = u0 + ((i + 0.5) / n) * (u1 - u0); slab(g, f, c - 0.1, v - 0.42, c + 0.1, v, 0, d, 't'); } slab(g, f, u0, v, u1, v + 0.2, 0, d + 0.06); }
/** Gabled porch with a deep pointed doorway. */
function porch(g: Geo, hi: boolean, f: Face, c: number, W: number, p: number, eave: number, apex: number, w: number, vs: number, orders: number, sill: number, piers = 0): void {
  const a = c - W / 2, b = c + W / 2, q = f.sub(0, f.len, 0, p), O: V2[] = [[a, 0], [b, 0], [b, eave], [c, apex], [a, eave]], t = 0.24, W0 = w + orders * 2 * t; g.use(STONE); sheet(g, q, O, hi ? [lancet(c, W0, 0.12, vs, 1, 5)] : []);
  g.use(BRICK); g.quad(f.p(a, 0, 0), f.p(a, 0, p), f.p(a, eave, p), f.p(a, eave, 0)); g.quad(f.p(b, 0, p), f.p(b, 0, 0), f.p(b, eave, 0), f.p(b, eave, p)); g.use(COPPER); const e = 0.16, k = ((apex - eave) / (W / 2)) * e; g.quad(f.p(a - e, eave - k, -0.4), f.p(a - e, eave - k, p - 0.3), f.p(c, apex, p - 0.3), f.p(c, apex, -0.4)); g.quad(f.p(b + e, eave - k, p - 0.3), f.p(b + e, eave - k, -0.4), f.p(c, apex, -0.4), f.p(c, apex, p - 0.3));
  g.use(STONE); for (const s of [-1, 1]) beam(g, f.p(c + s * (W / 2 + 0.12), eave - 0.12, p - 0.12), f.p(c, apex + 0.1, p - 0.12), 0.42, 0.26, [f.nx * 0.001, 1, f.nz * 0.001], hi); const tip = f.p(c, 0, p - 0.12); if (hi) knob(g, tip[0], tip[2], apex + 0.2, 1.1);
  if (!hi) { g.use(OAK); sheet(g, q, lancet(c, w + 0.3, sill, vs, 1, 3), [], 0.12); return; }
  for (let j = 0; j < orders; j++) { // recessed orders with a shaft in every angle
    const wo = W0 - j * 2 * t, wi = wo - 2 * t, d = p - j * 0.3; g.use(STONE); reveal(g, f, lancet(c, wo, 0.12, vs, 1, 5), d, d - 0.3, true); hood(g, f, c, wi, vs, wo / wi - t / wi, 0, t, d - 0.3, d - 0.32, 6); for (const s of [-1, 1]) { const u = c + s * (wi / 2 + t / 2); g.quad(f.p(u - t / 2, 0.12, d - 0.3), f.p(u + t / 2, 0.12, d - 0.3), f.p(u + t / 2, vs, d - 0.3), f.p(u - t / 2, vs, d - 0.3)); const x = f.p(c + s * (wo / 2 - 0.1), 0, d - 0.2); g.cylinder([x[0], sill, x[2]], [x[0], vs - 0.2, x[2]], 0.075, 0.075, 5, false); g.cylinder([x[0], vs - 0.24, x[2]], [x[0], vs + 0.02, x[2]], 0.08, 0.15, 5, 'top'); }
  }
  const back = p - orders * 0.3 - 0.25, in0 = lancet(c, w, 0.12, vs, 1, 5); g.use(STONE); reveal(g, f, in0, p - orders * 0.3, back, true); g.use(GL.warm); sheet(g, f, lancet(c, w, vs - 0.35, vs, 1, 5), [], back + 0.02); g.use(OAK); g.quad(f.p(c - w / 2, sill, back), f.p(c + w / 2, sill, back), f.p(c + w / 2, vs - 0.35, back), f.p(c - w / 2, vs - 0.35, back)); g.use(STONE); slab(g, f, c - w / 2, vs - 0.45, c + w / 2, vs - 0.27, back, back + 0.12, 'lr');
  doors(g, f.sub(0, f.len, sill, back + 0.03), c - w / 2 + 0.06, c + w / 2 - 0.06, vs - 0.5 - sill, 2, { frame: OAK, glass: GL.warm, pull: IRON, d: 0, panel: 0.62, rail: 0.13, lite: true }); const n = Math.max(1, Math.round((sill - 0.15) / 0.16)); g.use(STONE); g.quad(f.p(c - W0 / 2, sill, p), f.p(c + W0 / 2, sill, p), f.p(c + W0 / 2, sill, back), f.p(c - W0 / 2, sill, back)); steps(g, f, c - W0 / 2 - 0.2, c + W0 / 2 + 0.2, 0.15, n, (sill - 0.15) / n, 0.34, p);
  hood(g, q, c, W0, vs, 1, 0.02, 0.2, 0.1, 0, 6); const m = q.p(c, vs + W0 * 0.866 + (apex - vs - W0 * 0.866) * 0.36, 0.02); if (apex - vs - W0 * 0.866 > 1.2) { g.disc(m, f.n, 0.34, 10); g.use(DARK); g.disc([m[0] + f.nx * 0.02, m[1], m[2] + f.nz * 0.02], f.n, 0.22, 8); }
  if (piers) for (const s of [-1, 1]) { const x = f.p(c + s * (W / 2 + 0.15), 0, p - 0.35); pinnacle(g, true, x[0], x[2], 0.6, 0.05, eave + 0.4, piers); }
}

// ---- tower and spire -----------------------------------------------------------------------------------------------------------
function tower(g: Geo, hi: boolean): void {
  const R = rng(74); Face.ring(ringRect(-B, TZ - B, B, TZ + B)).forEach((f, side) => { // west, south, east, north
    const south = side === 1, north = side === 3, c = B, foot = north ? 18 : 0, big: [number, number, number, number] = [c, 2.9, south ? 9.9 : 13.4, 16.5], bells = [-1.42, 0, 1.42].map((e): [number, number, number, number] => [c + e, 1.0, 26.9, e ? 33 : 33.4]), arc = [0, 1, 2, 3, 4].map((i): [number, number, number, number] => [c + (i - 2) * 0.82, 0.56, 22.4, 23.45]);
    g.use(BRICK); const cut = [...(north ? [] : [big]), ...bells, ...arc]; sheet(g, f, rect(0, foot, f.len, 36.6), hi ? cut.map(([u, w, v0, vs]) => lancet(u, w, v0, vs, 1, w > 2 ? 4 : 4)) : []);
    if (!north) great(g, f, ...big, 3, STAINED[south ? 0 : 2]!, hi);
    for (const [u, w, v0, vs] of bells) {
      const l = lancet(u, w, v0, vs, 1, hi ? 4 : 2); if (!hi) { g.use(VOID); sheet(g, f, l, [], 0.12); continue; }
      g.use(STONE); reveal(g, f, l, 0, -0.6); g.use(VOID); sheet(g, f, l, [], -0.6); g.use(LOUVRE); for (let i = 0; i < 7; i++) { const v = v0 + 0.25 + i * 0.88; g.quad(f.p(u - w / 2, v, -0.12), f.p(u + w / 2, v, -0.12), f.p(u + w / 2, v + 0.42, -0.55), f.p(u - w / 2, v + 0.42, -0.55)); g.quad(f.p(u - w / 2, v - 0.07, -0.12), f.p(u + w / 2, v - 0.07, -0.12), f.p(u + w / 2, v, -0.12), f.p(u - w / 2, v, -0.12)); } g.use(STONE); hood(g, f, u, w, vs, 1, 0.01, 0.2, 0.12);
    }
    if (hi) {
      for (const [u, w, v0, vs] of arc) { const l = lancet(u, w, v0, vs, 1, 4); g.use(STONE); reveal(g, f, l, 0, -0.24); g.use(DARK); sheet(g, f, l, [], -0.24); }
      g.use(STONE); for (const e of [-2.12, -0.71, 0.71, 2.12]) { const p = f.p(c + e, 0, 0.09); g.cylinder([p[0], 26.8, p[2]], [p[0], 32.8, p[2]], 0.085, 0.085, 6, false); g.cylinder([p[0], 32.7, p[2]], [p[0], 33.02, p[2]], 0.09, 0.18, 6, 'top'); g.cylinder([p[0], 29.8, p[2]], [p[0], 29.94, p[2]], 0.125, 0.125, 6, false); }
      g.use(COPPER); g.quad(f.p(BW, 25.7, 0.42), f.p(f.len - BW, 25.7, 0.42), f.p(f.len - BW, 26.92, -0.02), f.p(BW, 26.92, -0.02)); corbels(g, f, BW, f.len - BW, 25.5, 0.63, 0.34); g.use(STONE); slab(g, f, BW, 21.95, f.len - BW, 22.2, 0, 0.2); corbels(g, f, BW, f.len - BW, 21.5, 0.73);
      corbels(g, f, BW, f.len - BW, 36.3, 0.55, 0.26);
    }
    const st: Stage[] = [{ y: 9.5, p: 1.5, slope: 0.9 }, { y: 18.5, p: 1.2, gable: 2.6 }, { y: 28.5, p: 0.92, slope: 1 }, { y: 41, p: 0.68, gable: 2.3 }];
    for (const u of [0, f.len - BW]) {
      buttress(g, f, u, u + BW, foot, north ? st.slice(2) : st, hi); if (!hi) continue; if (!north) { g.use(STONE); slab(g, f, u - 0.1, 0, u + BW + 0.1, 1.7, 0, 1.68); g.quad(f.p(u - 0.1, 1.7, 1.68), f.p(u + BW + 0.1, 1.7, 1.68), f.p(u + BW, 1.95, 1.5), f.p(u, 1.95, 1.5)); }
      g.use(STONE); for (const e of [0.06, BW - 0.06]) { for (const [y0, y1, d] of [[10.6, 18.2, 1.22], [29.9, 36.8, 0.7], [37.6, 40.7, 0.7]] as const) if (!north || y0 > 20) { const p = f.p(u + e, 0, d); g.cylinder([p[0], y0, p[2]], [p[0], y1, p[2]], 0.07, 0.07, 4, false); } } gablet(g, f, u + 0.1, u + BW - 0.1, 36.7, 1.2, 0.76, 0.6, STONE, false, 0.06);
    }
    // clock in its gable
    const G = f.sub(0, f.len, 0, 0.06); g.use(BRICK); g.face3(G.p(c - 2.25, 36.6, 0), G.p(c + 2.25, 36.6, 0), G.p(c, 41.4, 0)); g.use(SLATE); g.quad(f.p(c - 2.3, 36.6, -2.6), f.p(c - 2.3, 36.6, 0), f.p(c, 41.4, 0), f.p(c, 41.4, -2.6)); g.quad(f.p(c + 2.3, 36.6, 0), f.p(c + 2.3, 36.6, -2.6), f.p(c, 41.4, -2.6), f.p(c, 41.4, 0));
    g.use(STONE); for (const s of [-1, 1]) beam(g, f.p(c + s * 2.32, 36.55, 0), f.p(c, 41.45, 0), 0.36, 0.26, [f.nx * 0.001, 1, f.nz * 0.001], hi); const q = f.p(c, 0, 0); if (hi) knob(g, q[0], q[2], 41.5, 0.95);
    const m: V2 = [c, 38.35], at = (a: number, r: number, d: number): V3 => G.p(m[0] + Math.sin(a) * r, m[1] + Math.cos(a) * r, d); if (hi) { g.use(STONE); g.disc(at(0, 0, 0.05), f.n, 1.36, 24); hood(g, G, c, 2.9, 38.4, 1, 0, 0.16, 0.1); } g.use(DIAL); g.disc(at(0, 0, 0.12), f.n, 1.18, hi ? 24 : 10); if (!hi) return; g.use(IRON);
    for (let i = 0; i < 12; i++) { const a = i * 30 * D2R, w = 0.055; g.quad(at(a - w, 0.84, 0.135), at(a + w, 0.84, 0.135), at(a + w * 0.8, 1.08, 0.135), at(a - w * 0.8, 1.08, 0.135)); } const bar = (r: number, w: number, d: number): void => { const s = (e: number, k: number): V3 => G.p(m[0] + e, m[1] + k, d); g.quad(s(-w, -0.2), s(w, -0.2), s(w * 0.5, r), s(-w * 0.5, r)); }; hands(g, G, m[0], m[1], () => bar(0.62, 0.06, 0.145), () => bar(0.98, 0.045, 0.155));
  });
  // roof between the gables, corner pinnacles with copper flyers
  g.use(SLATE); const s = B - 0.1, O = octa(0, TZ, 3.1, 42.8), Q: V3[] = [[s, 36.7, TZ - s], [-s, 36.7, TZ - s], [-s, 36.7, TZ + s], [s, 36.7, TZ + s]], mid: V3 = [0, 30, TZ]; for (let i = 0; i < 4; i++) { facet(g, mid, Q[i]!, O[i * 2]!, O[i * 2 + 1]!); facet(g, mid, Q[i]!, Q[(i + 1) % 4]!, O[(i * 2 + 2) % 8]!, O[i * 2 + 1]!); }
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const x = i * 3.35, z = TZ + j * 3.35; g.use(STONE); oct(g, x, z, hi ? [[0.62, 41], [0.62, 43.2], [0.7, 43.3], [0.7, 43.45], [0.44, 43.75], [0.44, 46.1], [0.62, 46.25], [0.62, 46.45], [0.5, 46.5], [0.36, 47.2], [0.08, 49.1]] : [[0.62, 41], [0.44, 43.7], [0.5, 46.4], [0, 49.5]]); if (!hi) continue; for (let k = 0; k < 8; k += 2) { const p = octa(x, z, 0.52, 46.35), a = p[k]!, b = p[k + 1]!; g.face3(a, b, [(a[0] + b[0]) / 2, 47.25, (a[2] + b[2]) / 2]); } g.use(DARK); knob(g, x, z, 48.95, 0.75); g.use(COPPER); beam(g, [i * 3.0, 43.9, TZ + j * 3.0], [i * 2.0, 45.7, TZ + j * 2.0], 0.24, 0.3); beam(g, [i * 3.0, 43.2, TZ + j * 3.0], [i * 2.15, 44.7, TZ + j * 2.15], 0.16, 0.18); }
  // south gable of the nave either side of the tower
  const n = Face.from(-NAVE, 16.35, NAVE, 16.35); g.use(BRICK); sheet(g, n, [[0, 8], [n.len, 8], [n.len, EAVE], [n.len / 2, RIDGE], [0, EAVE]]);
  spire(g, hi, R);
}
function spire(g: Geo, hi: boolean, R: () => number): void {
  const S: [number, number, number, number][] = [[3.02, 43.2, 2.32, 52.9], [2.1, 55, 1.44, 66], [1.2, 67.4, 0.36, 79]]; g.use(COPPER); if (!hi) { oct(g, 0, TZ, [[3.1, 42.7], [2.32, 52.9], [2.62, 53.4], [2.1, 55], [1.44, 66], [1.6, 66.4], [1.2, 67.4], [0.36, 79], [0.4, 80.6], [0, 81.4]]); g.use(IRON); g.cylinder([0, 81.2, TZ], [0, 87.6, TZ], 0.09, 0.05, 4, false); return; }
  oct(g, 0, TZ, [[3.1, 42.6], [3.3, 42.8], [3.3, 43.05], [3.02, 43.2], [2.32, 52.9], [2.32, 52.9], [2.62, 53.35], [2.62, 53.6], [2.5, 53.65], [2.5, 54.45], [2.66, 54.55], [2.66, 54.75], [2.1, 55], [1.44, 66], [1.44, 66], [1.64, 66.3], [1.64, 66.45], [1.52, 66.5], [1.52, 67], [1.64, 67.08], [1.64, 67.2], [1.2, 67.4], [0.36, 79], [0.36, 79], [0.52, 79.15], [0.52, 79.35], [0.3, 79.45], [0.3, 80.55], [0.46, 80.68], [0.46, 80.8], [0.08, 81.5]]);
  // little arcades on the two bands, crockets up every arris
  for (const [a, y0, y1, n] of [[2.5, 53.72, 54.38, 4], [1.52, 66.56, 66.95, 3]] as const) { const p = octa(0, TZ, a, 0); g.use(SEAM); for (let i = 0; i < 8; i++) { const q = p[i]!, r = p[(i + 1) % 8]!, f = Face.from(q[0], q[2], r[0], r[2]); for (let k = 0; k < n; k++) { const c = ((k + 0.5) / n) * f.len, w = (f.len / n) * 0.3; g.quad(f.p(c - w, y0, 0.012), f.p(c + w, y0, 0.012), f.p(c + w, y1, 0.012), f.p(c - w, y1, 0.012)); } } }
  g.use(COPPER); for (const [a0, y0, a1, y1] of S) for (let e = 0; e < 8; e++) { const t = (22.5 + 45 * e) * D2R, c = Math.cos(t), n = -Math.sin(t), m = Math.round((y1 - y0) / 0.8); for (let i = 0; i < m; i++) { const k = (i + 0.35) / m, y = lerp(y0, y1, k), r = lerp(a0, a1, k) / C8 - 0.02, z = 0.55 + 0.45 * (1 - k * 0.4) * (r / 3 + 0.35), P = (o: number, s: number, h: number): V3 => [c * (r + o) - n * s, y + h, TZ + n * (r + o) + c * s], T = P(0.26 * z, 0, 0.24 * z), A = P(0, 0.09 * z, 0), D = P(0, -0.09 * z, 0), U = P(-0.03, 0, 0.36 * z), from = P(-0.4, 0, 0.1); facet(g, from, A, D, T); facet(g, from, A, T, U); facet(g, from, D, U, T); } }
  // lucarnes on the four main faces
  for (const [y, w, h, gab, a, back] of [[43.2, 1.35, 2.5, 1.9, 3.0, 0.75], [55, 0.86, 1.6, 1.3, 2.12, 0.5], [67.35, 0.52, 1.0, 0.95, 1.22, 0.36]] as const) for (const [nx, nz] of [[-1, 0], [0, 1], [1, 0], [0, -1]] as const) {
    const o: V3 = [nx * a - (nz * w) / 2, 0, TZ + nz * a + (nx * w) / 2], f = new Face(o, nz, -nx, w), c = w / 2; g.use(COPPER); slab(g, f, 0, y, w, y + h, -back, 0.12, 'b'); g.face3(f.p(0, y + h, 0.12), f.p(w, y + h, 0.12), f.p(c, y + h + gab, 0.12)); g.quad(f.p(-0.1, y + h - 0.16, -back), f.p(-0.1, y + h - 0.16, 0.2), f.p(c, y + h + gab + 0.1, 0.2), f.p(c, y + h + gab + 0.1, -back - 0.4)); g.quad(f.p(w + 0.1, y + h - 0.16, 0.2), f.p(w + 0.1, y + h - 0.16, -back), f.p(c, y + h + gab + 0.1, -back - 0.4), f.p(c, y + h + gab + 0.1, 0.2));
    g.use(VOID); sheet(g, f, lancet(c, w * 0.6, y + 0.22, y + h * 0.78, 1, 3), [], 0.13); g.use(SEAM); const m = 5; for (let i = 0; i < m; i++) { const v = lerp(y + 0.3, y + h * 0.78, i / m); g.quad(f.p(c - w * 0.3, v, 0.17), f.p(c + w * 0.3, v, 0.17), f.p(c + w * 0.3, v + (h * 0.07), 0.14), f.p(c - w * 0.3, v + (h * 0.07), 0.14)); } const p = f.p(c, 0, 0.12); g.cylinder([p[0], y + h + gab, p[2]], [p[0], y + h + gab + w * 0.9, p[2]], 0.035, 0.02, 4, false); g.box(p[0], y + h + gab + w * 0.62, p[2], 0.05 + 0.3 * w * Math.abs(nz), 0.05, 0.05 + 0.3 * w * Math.abs(nx));
  }
  void R; g.use(IRON); g.cylinder([0, 81.3, TZ], [0, 87.4, TZ], 0.07, 0.035, 6); for (const a of [0, 90]) { const c = Math.cos(a * D2R), n = Math.sin(a * D2R); beam(g, [-c * 0.95, 85.2, TZ - n * 0.95], [c * 0.95, 85.2, TZ + n * 0.95], 0.06, 0.06); for (const s of [-1, 1]) { beam(g, [c * s * 0.5, 84.0, TZ + n * s * 0.5], [0, 82.6, TZ], 0.05, 0.05); g.ellipsoid([c * s * 0.98, 85.2, TZ + n * s * 0.98], [0.09, 0.14, 0.09], 6, 4); } } g.quad2([0.1, 86.0, TZ], [1.05, 86.12, TZ], [1.05, 86.52, TZ], [0.1, 86.4, TZ]); g.quad2([-0.8, 86.12, TZ], [-0.1, 86.22, TZ], [-0.1, 86.32, TZ], [-0.8, 86.42, TZ]);
}

// ---- church body ----------------------------------------------------------------------------------------------------------------
/** Copper slope from an eave line up to a ridge line, with standing seams. */
function copper(g: Geo, hi: boolean, a: V3, b: V3, c: V3, d: V3, step = 1.05): void { g.use(COPPER); facet(g, null, a, b, c, d); if (!hi) return; g.use(SEAM); const n = Math.floor(v3.len(v3.sub(b, a)) / step), L3 = (p: V3, q: V3, t: number): V3 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t) + 0.03, lerp(p[2], q[2], t)]; for (let i = 0; i <= n; i++) { const t0 = Math.max(0, i / n - 0.022 / v3.len(v3.sub(b, a))), t1 = t0 + 0.044 / v3.len(v3.sub(b, a)); facet(g, null, L3(a, b, t0), L3(a, b, t1), L3(d, c, t1), L3(d, c, t0)); } }
/** Everything that exists once on the west and once on the east side. */
function flank(g: Geo, hi: boolean, s: -1 | 1): void {
  const R = rng(s > 0 ? 5 : 6), wall = (x: number, za: number, zb: number): [Face, (z: number) => number] => (s < 0 ? [Face.from(-x, za, -x, zb), (z) => z - za] : [Face.from(x, zb, x, za), (z) => zb - z]), pick = () => STAINED[Math.floor(R() * 3)]!;
  // aisle
  const [f, U] = wall(AX, -23.2, 13), tri = [...triple(U(10), 2.9, 7.5, 1.02, 1.3), ...triple(U(4.1), 2.9, 7.5, 1.02, 1.3), ...triple(U(-18.2), 2.9, 7.5, 1.02, 1.3), [U(-1.55), 1, 2.9, 7.2], [U(-13), 1, 2.9, 7.2]] as [number, number, number, number][]; g.use(BRICK); sheet(g, f, rect(0, 1.6, f.len, AISLE), hi ? tri.map(([c, w, a, b]) => lancet(c, w, a, b)) : []); for (const [c, w, a, b] of tri) light(g, f, c, w, a, b, pick(), hi);
  g.use(STONE); slab(g, f, 0, 0, f.len, 1.6, 0, 0.18); if (hi) { slab(g, f, 0, 2.45, f.len, 2.68, 0, 0.13); corbels(g, f, 0, f.len, AISLE - 0.3, 1.35, 0.15); }
  for (const z of [7, 1.3, -15]) { const u = U(z); buttress(g, f, u - 0.52, u + 0.52, 0, [{ y: 4, p: 1.4, slope: 0.95 }, { y: 7.1, p: 1.02, slope: 0.8 }], hi); const p = f.p(u, 0, 0.42); pinnacle(g, hi, p[0], p[2], 0.4, 7.2, 11.3, 14.9); if (hi) { g.use(STONE); slab(g, f, u - 0.62, 0, u + 0.62, 1.5, 0, 1.56); } }
  copper(g, hi, [s * (AX + 0.3), AISLE, -23.2], [s * (AX + 0.3), AISLE, 13.5], [s * NAVE, CLER, 13.5], [s * NAVE, CLER, -23.2]);
  g.use(DARK); slab(g, f, 0, AISLE - 0.16, f.len, AISLE + 0.01, 0, 0.3); // clerestory
  const [c, V] = wall(NAVE, -23.2, 16.3), cl = [12.6, 7, 1.3, -4.6, -10.4, -16, -20.6].flatMap((z) => [-0.78, 0, 0.78].map((e): [number, number, number, number] => [V(z) + e, 0.56, 13.3, e ? 14.7 : 15])); g.use(BRICK); sheet(g, c, rect(0, CLER - 0.3, c.len, EAVE), hi ? cl.map(([u, w, a, b]) => lancet(u, w, a, b, 1, 2)) : []);
  for (const [u, w, a, b] of cl) { if (!hi) { g.use(STAINED[2]!); g.quad(c.p(u - w / 2, a, 0.12), c.p(u + w / 2, a, 0.12), c.p(u + w / 2, b + 0.3, 0.12), c.p(u - w / 2, b + 0.3, 0.12)); continue; } const l = lancet(u, w, a, b, 1, 2); g.use(STONE); reveal(g, c, l, 0, -0.2); g.use(pick()); sheet(g, c, l, [], -0.2); }
  if (hi) corbels(g, c, 0, c.len, EAVE - 0.4, 1.4, 0.15); g.use(DARK); slab(g, c, 0, EAVE - 0.2, c.len, EAVE, 0, 0.36); copper(g, hi, [s * (NAVE + 0.36), EAVE, -23.2], [s * (NAVE + 0.36), EAVE, 16.4], [0, RIDGE, 16.4], [0, RIDGE, -23.2]);
  for (const z of [12.6, -22.4]) { g.use(STONE); g.box(s * 7.3, 15.4, z, 1.45, 7, 1.45, 'y'); g.box(s * 7.3, 19.05, z, 1.7, 0.3, 1.7); }
  // gabled porch bays with their turrets
  for (const [z0, z1, r, tip, door] of [[13.5, 21.7, 1.28, 20.1, 4.7], [-11, -3.1, 1.1, 18, 4.1]] as const) {
    const [w, T] = wall(14.6, z0, z1), m = T((z0 + z1) / 2), H = w.len / 2, set = triple(m, 7.3, 10.2, 0.95, 1.18); g.use(BRICK); sheet(g, w, [[0, 0], [w.len, 0], [w.len, 11.4], [m, 15.9], [0, 11.4]], hi ? set.map(([a, b, v, e]) => lancet(a, b, v, e)) : []); for (const [a, b, v, e] of set) light(g, w, a, b, v, e, pick(), hi);
    g.use(BRICK); g.quad(w.p(w.len, 0, -0.45), w.p(0, 0, -0.45), w.p(0, 11.4, -0.45), w.p(w.len, 11.4, -0.45)); g.face3(w.p(w.len, 11.4, -0.45), w.p(0, 11.4, -0.45), w.p(m, 15.9, -0.45)); g.use(STONE); for (const e of [-1, 1]) beam(g, w.p(m + e * H, 11.35, -0.2), w.p(m, 15.95, -0.2), 0.66, 0.28, [w.nx * 0.001, 1, w.nz * 0.001], hi); if (hi) { hood(g, w, m, 3.9, 9.7, 0.95, 0, 0.22, 0.1, 0, 7); const k = w.p(m, 0, -0.2); knob(g, k[0], k[2], 16, 1.3); }
    for (const z of [z0 + 0.55, z1 - 0.55]) turret(g, hi, s * 14.35, z, r, tip); for (const z of [z0, z1]) { const q = z === z0 ? Face.from(s * (s > 0 ? 14.6 : 7.6), z, s * (s > 0 ? 7.6 : 14.6), z) : Face.from(s * (s > 0 ? 7.6 : 14.6), z, s * (s > 0 ? 14.6 : 7.6), z); if (z !== 21.7) { g.use(BRICK); sheet(g, q, rect(0, 0, q.len, 10.2)); } }
    const e = 10.1, top = z0 > 0 ? 13.7 : 12.9, mz = (z0 + z1) / 2, x0 = s * 14.2, x1 = s * (z0 > 0 ? 3.6 : 7.7); copper(g, hi, [x0, e, z0 - 0.2], [x1, e, z0 - 0.2], [x1, top, mz], [x0, top, mz]); copper(g, hi, [x0, e, z1 - 0.1], [x1, e, z1 - 0.1], [x1, top, mz], [x0, top, mz]);
    porch(g, hi, w, m, door, 1.75, 4.1, 7.8, 1.75, 2.75, 2, 0.31);
  }
  // raking front wall beside the tower
  const a = Face.from(s < 0 ? -13.6 : 3.4, 21.75, s < 0 ? -3.4 : 13.6, 21.75), hiEnd = s < 0 ? a.len : 0, O: V2[] = s < 0 ? [[0, 0], [a.len, 0], [a.len, 16.2], [0, 8.4]] : [[0, 0], [a.len, 0], [a.len, 8.4], [0, 16.2]], mu = s < 0 ? 5.3 : a.len - 5.3, W = triple(mu, 3.1, 6.6, 1.02, 1.32); g.use(BRICK); sheet(g, a, O, hi ? W.map(([p, q, v, e]) => lancet(p, q, v, e)) : []); for (const [p, q, v, e] of W) light(g, a, p, q, v, e, pick(), hi);
  g.quad(a.p(a.len, 0, -0.4), a.p(0, 0, -0.4), a.p(0, O[3]![1], -0.4), a.p(a.len, O[2]![1], -0.4)); g.use(STONE); slab(g, a, 0, 0, a.len, 1.6, 0, 0.18); if (hi) { slab(g, a, 0, 2.45, a.len, 2.68, 0, 0.13); hood(g, a, mu, 4.5, 6.3, 0.85, 0, 0.2, 0.05, 0, 7); const n = 17; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, u = s < 0 ? t * a.len : (1 - t) * a.len, v = lerp(8.4, 16.2, t) - 0.75; slab(g, a, u - 0.11, v - 0.45, u + 0.11, v + 0.35, 0, 0.13, 't'); } } beam(g, a.p(a.len - hiEnd, 8.45, -0.2), a.p(hiEnd, 16.25, -0.2), 0.7, 0.26, [0, 1, 0.001], hi);
  // chapel at the north end of the aisle: its roof falls to the north, from the end turret down to a pinnacle on the corner; a pointed door up some steps
  const LO = 4.9, UP = 8.7, [k, K] = wall(13.1, -29.1, -23.2), uN = K(-29.1), uS = K(-23.2); g.use(BRICK); sheet(g, k, s < 0 ? [[0, 0], [k.len, 0], [k.len, UP], [0, LO]] : [[0, 0], [k.len, 0], [k.len, LO], [0, UP]]); if (hi) oakDoor(g, k, K(-26), 1.2, 0.62, 2.5, OAK, { d: 0.06, hinge: s < 0 ? 'l' : 'r' }); else { g.use(OAK); sheet(g, k, lancet(K(-26), 1.2, 0.62, 2.5), [], 0.06); }
  if (hi) { g.use(STONE); hood(g, k, K(-26), 1.2, 2.5, 1, 0, 0.3, 0.14); for (const u of [K(-26) - 0.75, K(-26) + 0.75]) slab(g, k, u - 0.15, 0.62, u + 0.15, 2.5, 0, 0.14, 'b'); steps(g, k, K(-26) - 0.95, K(-26) + 0.95, 0.15, 3, 0.157, 0.32, 0.16); slab(g, k, 0, 0, k.len, 0.62, 0, 0.16, 'b'); for (let i = 0; i < 9; i++) { const t = (i + 0.9) / 9.6, u = lerp(uN, uS, t), v = lerp(LO, UP, t) - 0.6; slab(g, k, u - 0.1, v - 0.35, u + 0.1, v + 0.3, 0, 0.12, 't'); } }
  g.use(STONE); beam(g, k.p(uN, LO + 0.1, -0.2), k.p(uS, UP + 0.1, -0.2), 0.62, 0.26, [0, 1, 0.001], hi); g.box(s * 13.05, 1.75, -29.05, 1.2, 3.5, 1.2); pinnacle(g, hi, s * 13.05, -29.05, 0.44, 3.5, 7.2, 11);
  const n = Face.from(s > 0 ? 13.1 : -7.5, -29.1, s > 0 ? 7.5 : -13.1, -29.1); g.use(BRICK); sheet(g, n, rect(0, 0, n.len, LO)); const cw: [V3, V3, V3, V3] = [[s * 12.95, LO, -29.3], [s * 7.5, LO, -29.3], [s * 7.5, UP, -23.2], [s * 12.95, UP, -23.2]]; copper(g, hi, ...cw); turret(g, hi, s * 12.7, -22.4, 0.95, 18.6);
  if (s < 0) { const h = Face.from(-14.4, -33.6, -14.4, -30.3); g.use(BRICK); sheet(g, h, rect(0, 0, h.len, 2.4)); for (const z of [-33.6, -30.3]) sheet(g, z < -33 ? Face.from(-13.1, z, -14.4, z) : Face.from(-14.4, z, -13.1, z), z < -33 ? [[0, 0], [1.3, 0], [1.3, 2.4], [0, 4.1]] : [[0, 0], [1.3, 0], [1.3, 4.1], [0, 2.4]]); copper(g, hi, [-14.55, 2.3, -33.75], [-14.55, 2.3, -30.15], [-13.15, 4.15, -30.15], [-13.15, 4.15, -33.75], 0.7); }
  const e = Face.from(s > 0 ? 13 : -7.65, -23.2, s > 0 ? 7.65 : -13, -23.2); g.use(BRICK); sheet(g, e, s > 0 ? [[0, 0], [e.len, 0], [e.len, CLER + 0.7], [0, AISLE + 0.5]] : [[0, 0], [e.len, 0], [e.len, AISLE + 0.5], [0, CLER + 0.7]]);
}
function choir(g: Geo, hi: boolean): void {
  const P: V2[] = [[7.6, -23.2], [7.6, -29.9], [3.9, -33.4], [-3.9, -33.4], [-7.6, -29.9], [-7.6, -23.2]], H = 12.2;
  for (let i = 0; i < 5; i++) { const f = Face.from(P[i]![0], P[i]![1], P[i + 1]![0], P[i + 1]![1]), c = f.len / 2, wide = i > 0 && i < 4; g.use(BRICK); sheet(g, f, rect(0, 0, f.len, H), hi && wide ? [lancet(c, 2.7, 4, 7.9)] : []); if (wide) great(g, f, c, 2.7, 4, 7.9, 2, STAINED[i % 3]!, hi); g.use(STONE); slab(g, f, 0, 0, f.len, 1.6, 0, 0.18); if (hi) corbels(g, f, 0, f.len, H - 0.4, 1.3, 0.15); g.use(DARK); slab(g, f, -0.15, H - 0.16, f.len + 0.15, H + 0.01, 0, 0.37); if (wide) for (const u of [-0.45, f.len - 0.45]) buttress(g, f, u, u + 0.9, 0, [{ y: 4, p: 0.95, slope: 0.7 }, { y: 9, p: 0.6, slope: 0.9 }], hi); }
  const e = 0.35, Q = P.map(([x, z]): V3 => [x + Math.sign(x) * e, H, z < -23.3 ? z - e : z]), A: V3 = [0, 19.7, -26.6], C: V3 = [0, 19.7, -23.2]; copper(g, hi, Q[0]!, Q[1]!, A, C); copper(g, hi, Q[4]!, Q[5]!, C, A); g.use(COPPER); for (let i = 1; i < 4; i++) facet(g, null, Q[i]!, Q[i + 1]!, A);
  // north gable of the nave with its cross, vestry
  const n = Face.from(NAVE, -23.2, -NAVE, -23.2), m = n.len / 2; g.use(BRICK); sheet(g, n, [[0, CLER - 1], [n.len, CLER - 1], [n.len, EAVE], [m, RIDGE + 0.6], [0, EAVE]]); const b = n.back(-0.5); sheet(g, b, [[0, EAVE - 0.5], [n.len, EAVE - 0.5], [n.len, EAVE], [m, RIDGE + 0.6], [0, EAVE]]); g.use(STONE); for (const s of [-1, 1]) beam(g, n.p(m + s * (m + 0.2), EAVE + 0.05, -0.25), n.p(m, RIDGE + 0.7, -0.25), 0.7, 0.26, [0, 1, 0.001], hi);
  g.use(BRICK); const so = Face.from(-NAVE, 16.38, NAVE, 16.38); sheet(g, so, [[0, CLER - 0.3], [so.len, CLER - 0.3], [so.len, EAVE], [m, RIDGE], [0, EAVE]]); g.use(STONE); const t: V3 = [0, RIDGE + 0.8, -22.95]; g.box(t[0], t[1] + 0.85, t[2], 0.2, 1.9, 0.2); g.box(t[0], t[1] + 1.2, t[2], 1.1, 0.2, 0.2);
  const v = ringRect(-13.2, -42.2, -7.3, -30.2); g.use(BRICK); g.extrude(v, 0, 4.4, { top: true, topMat: SLATE }); if (!hi) return; g.use(STONE); for (const f of Face.ring(v)) { slab(g, f, -0.08, 4.4, f.len + 0.08, 4.65, -0.4, 0.1); slab(g, f, 0, 0, f.len, 0.9, 0, 0.12); for (let u = 1.6; u < f.len - 1; u += 2.4) { g.use(STONE); slab(g, f, u - 0.6, 1.4, u + 0.6, 3.4, 0, 0.05); g.use(GL.dim); g.quad(f.p(u - 0.46, 1.54, 0.06), f.p(u + 0.46, 1.54, 0.06), f.p(u + 0.46, 3.26, 0.06), f.p(u - 0.46, 3.26, 0.06)); g.use(STONE); slab(g, f, u - 0.04, 1.5, u + 0.04, 3.3, 0.05, 0.1); } }
}

function build(hi: boolean): Geo {
  const g = new Geo(); tower(g, hi); flank(g, hi, -1); flank(g, hi, 1); choir(g, hi);
  const f = Face.from(-B, TZ + B, B, TZ + B); porch(g, hi, f, B, 5.6, 3.6, 5.6, 10.6, 2.5, 3.9, 3, 0.95, 10.4);
  if (hi) { // name board on the lawn towards Church and King
    const p: V3 = [-24, 0, 34.5], b = new Face([p[0] - 0.75, 0, p[2] - 0.75], 0.7071, 0.7071, 2.1); g.use(IRON); for (const u of [0, 2.1]) g.box(...b.p(u, 1.15, 0), 0.09, 2.3, 0.09); slab(g, b, 0.1, 0.9, 2.0, 2.1, -0.03, 0.03); g.use(L.brass); slab(g, b, 0.3, 1.72, 1.8, 1.76, 0.03, 0.04);
  }
  return clean(g);
}

export const stJames: LandmarkDef = {
  id: 'st-james', name: 'Cathedral Church of St. James', x: OX, z: OZ, yaw: 0,
  blurb: 'Anglican cathedral of 1853. When the copper spire was finished in 1874 it was the tallest structure in Canada, and sailors on Lake Ontario steered by it.',
  clear: [shift(ccw([-16.5, -43, -16.5, 28, 16.5, 28, 16.5, -36, -5, -36, -5, -43]), OX, OZ)],
  view: lookFrom(598, -146, 652, -186),
  build() {
    const W = (r: number[]) => shift(r, OX, OZ); return {
      geo: build(true), far: build(false), solid: [ringRect(-14.4, -23.4, 14.4, 13.8), ringRect(-15.6, 13, 15.6, 21.9), ringRect(-15.6, -11.4, 15.6, -2.8), ringRect(-4.95, 13, 4.95, 25), ringRect(-3.6, 24, 3.6, 28), ringRect(-13.3, -29.2, 13.3, -23), ringRect(-13.3, -42.3, -7.2, -28), ringRect(-14.45, -33.65, -13.1, -30.25), ccw([-7.7, -28, 7.7, -28, 7.7, -30, 4, -33.6, -4, -33.6, -7.7, -30])].map(W),
      lights: [{ pos: [0, 3.4, 27.4], color: [1, 0.78, 0.5], intensity: 16, range: 11 }, { pos: [-17, 2.8, 17.6], color: [1, 0.78, 0.5], intensity: 12, range: 9 }, { pos: [-9, 1, 31], color: [1, 0.82, 0.58], intensity: 130, range: 46, dir: [0.17, 0.95, -0.24], cone: 0.8 }, { pos: [9, 1, 31], color: [1, 0.82, 0.58], intensity: 130, range: 46, dir: [-0.17, 0.95, -0.24], cone: 0.8 }],
    };
  },
};
