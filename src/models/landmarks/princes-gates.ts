/**
 * The Princes' Gates (Chapman and Oxley, 1927), the way into Exhibition Place: a triumphal arch with the winged Victory on her vessel, two straight colonnades of
 * nine columns each, and at both ends a hollow-curved pylon with a fountain. Place and outline from OpenStreetMap, the height (27.2 m) from the City's massing model,
 * everything else from photos on Wikimedia Commons (docs/credits/landmarks.md). The sculptures are baked: tools/landmarks/sculpt, statues.ts.
 * Local axes: the front, to the east, looks to -z; +x is south, left for somebody who comes from the city.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Face, TAU, archivolt, boss, lerp, lookFrom, rect, ringRect, slab, sweep, worldRing } from './kit.ts';
import { ride } from '../ride.ts';
import { flag } from './dress.ts';
import { S, ashlar, base, course, dentils, doric, eggs, ironwork, shaft } from './gates-stone.ts';
import { letters, lettersWidth, type Sheet } from './letters.ts';
import type { StatueAt } from './statues.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const X = -2592.9, Z = 640, YAW = -1.513, /** the pavement of the plaza */ UP = 0.15;
/** Half width and half depth of the arch's body, opening, springing; column axes. */
const HW = 7.5, HD = 3.5, R = 3.65, VS = 9.1, CX = 6.16, CZ = 4.9;
/** Heights: capital, top of the frieze, of the cornice, wall of the attic, its cornice, parapet. */
const Y = { cap: 10.85, arch: 12.2, frieze: 13.0, bed: 13.95, top: 14.98, attic: 15.85, crown: 17.15, lead: 17.55, parapet: 18.2 } as const;
/** Colonnades: first axis, pitch, end; architrave, frieze, cornice, parapet. */
const COL = { x0: 9.75, step: 2.8, n: 9, r: 0.55, end: 34.9, y0: 7.7, y1: 8.2, y2: 9.1, y3: 9.62, y4: 10.2 } as const;
/** Pylons: middle of their curve, radius of the hollow front and of the back, how far round. */
const PY = { cx: 34.9, cz: -11.1, r0: 9.9, r1: 13.6, a: Math.PI / 3 } as const;
const WATER = defineMaterial('lm.pg.water', { color: [0.93, 0.95, 0.98], rough: 0.25, translucent: 0.12, emissive: [0.8, 0.92, 1], emit: 0.6, channel: Emit.Always, noSnow: true, atlas: 'spray' }), POOL = defineMaterial('lm.pg.pool', { color: [0.1, 0.13, 0.115], rough: 0.05, coat: 0.5, noSnow: true }), PAVE = defineMaterial('lm.pg.brick', { color: [0.5, 0.33, 0.27], rough: 0.9, tex: 'pavers_brick' });

const FRONT = new Face([0, 0, -HD], -1, 0, 1), BACK = new Face([0, 0, HD], 1, 0, 1);
/** Quarter of the entablature's plan from the middle of the front to the left side, and the whole made of four of them. */
const QUARTER: V2[] = [[-4.75, -3.5], [-4.75, -3.75], [-5.35, -3.75], [-5.35, -5.72], [-6.97, -5.72], [-6.97, -3.75], [-7.62, -3.75], [-7.62, -2.9], [-7.86, -2.9]];
const sideOf = (q: V2[], s: 1 | -1): number[] => (s < 0 ? [...q, ...q.map(([x, z]): V2 => [x, -z]).reverse()] : [...q.map(([x, z]): V2 => [-x, -z]), ...q.map(([x, z]): V2 => [-x, z]).reverse()]).flat(), whole = (q: V2[]): number[] => [...sideOf(q, -1), ...sideOf(q, 1)];
const ATTIC: V2[] = [[-5.05, -3.15], [-5.05, -3.62], [-7.42, -3.62], [-7.42, -2.2], [-7.2, -2.2]];
/** The two sides of a flat strip that stands out of a wall. */
const edges = (g: Geo, f: Sheet, u0: number, v0: number, u1: number, v1: number, d0: number, d1: number): void => { g.quad(f.p(u0, v0, d0), f.p(u0, v0, d1), f.p(u0, v1, d1), f.p(u0, v1, d0)); g.quad(f.p(u1, v0, d1), f.p(u1, v0, d0), f.p(u1, v1, d0), f.p(u1, v1, d1)); };

/** Barrel vault with sunk panels in two steps, 13 round and 5 deep. The flowers in them come with the statues. */
const COFFERS = { n: 13, m: 5, a0: 0.07 } as const;
function vault(g: Geo, hi: boolean): void {
  const P = (t: number, w: number, r: number): V3 => [Math.cos(t) * r, VS + Math.sin(t) * r, w], q = (t0: number, w0: number, t1: number, w1: number, r: number): void => { g.quad(P(t0, w0, r), P(t0, w1, r), P(t1, w1, r), P(t1, w0, r)); }; g.use(S.wall);
  if (!hi) { for (let i = 0; i < 10; i++) q((i / 10) * Math.PI, -HD, ((i + 1) / 10) * Math.PI, HD, R + 0.08); return; }
  const { n, m, a0 } = COFFERS, da = (Math.PI - 2 * a0) / n, dw = (HD * 2 - 0.5) / m; q(0, -HD, a0, HD, R); q(Math.PI - a0, -HD, Math.PI, HD, R); for (let i = 0; i < n; i++) for (const s of [-1, 1]) q(a0 + i * da, Math.min(s * HD, s * (HD - 0.25)), a0 + (i + 1) * da, Math.max(s * HD, s * (HD - 0.25)), R);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    let [t0, t1, w0, w1] = [a0 + i * da, a0 + (i + 1) * da, -HD + 0.25 + j * dw, -HD + 0.25 + (j + 1) * dw], r = R; for (const [k, rib, deep] of [[0, 0.13, 0.1], [1, 0.07, 0.09]] as const) {
      const a = rib / R, [T0, T1, W0, W1] = [t0 + a, t1 - a, w0 + rib, w1 - rib]; g.use(k ? S.wall : S.trim); q(t0, w0, T0, w1, r); q(T1, w0, t1, w1, r); q(T0, w0, T1, W0, r); q(T0, W1, T1, w1, r); g.use(S.soot); const e = r + deep;
      g.quad(P(T0, W0, r), P(T0, W1, r), P(T0, W1, e), P(T0, W0, e)); g.quad(P(T1, W1, r), P(T1, W0, r), P(T1, W0, e), P(T1, W1, e)); g.quad(P(T1, W0, r), P(T0, W0, r), P(T0, W0, e), P(T1, W0, e)); g.quad(P(T0, W1, r), P(T1, W1, r), P(T1, W1, e), P(T0, W1, e)); [t0, t1, w0, w1, r] = [T0, T1, W0, W1, e]; }
    g.use(S.warm); q(t0, w0, t1, w1, r);
  }
}

function archBody(g: Geo, hi: boolean): void {
  const gap = (v0: number, v1: number): [V2, V2] | null => { const h = (v: number): number => Math.sqrt(Math.max(0, 4.3 ** 2 - (v - VS) ** 2)), a = h(v0), b = h(v1); return a <= 0 ? null : [[-a, -b], [a, b]]; };
  for (const [k, f] of [FRONT, BACK].entries()) {
    const seed = 3 + k * 5; ashlar(g, f, -HW, 0.9, HW, VS, hi, { seed, gap: () => [[-R, -R], [R, R]] }); ashlar(g, f, -HW, VS, HW, Y.bed, hi, { seed: seed + 1, gap });
    for (const s of [-1, 1]) { // strips behind the column
      const at = (u: number): number => s * u, strip = (a: number, b: number, d: number): void => { const [u0, u1] = [Math.min(at(a), at(b)), Math.max(at(a), at(b))]; ashlar(g, f, u0, 0.9, u1, Y.arch, hi, { d, seed: seed + 7 + s, len: 1.7 }); g.use(S.wall); edges(g, f, u0, 0.9, u1, Y.arch, 0, d); }; strip(4.75, HW, 0.24); strip(5.35, 6.97, 0.36);
    }
    const O = 3.95; g.use(S.trim); archivolt(g, f, 0, VS, R, O - R, 0.12, hi ? 32 : 12, VS, true); archivolt(g, f, 0, VS, O, 0.27, 0.17, hi ? 32 : 12, VS, true); archivolt(g, f, 0, VS, O + 0.27, 0.22, 0.24, hi ? 32 : 12, VS, true);
    { const n = hi ? 32 : 12, P = (i: number, d: number): V3 => { const a = Math.PI * (1 - i / n); return f.p(Math.cos(a) * R, VS + Math.sin(a) * R, d); }; for (let i = 0; i < n; i++) g.quad(P(i + 1, 0.12), P(i, 0.12), P(i, -0.02), P(i + 1, -0.02));
      for (const [r, d0, d1] of [[O, 0.11, 0.17], [O + 0.27, 0.16, 0.24]] as const) for (let i = 0; i < n; i++) { const q = (j: number, d: number): V3 => { const a = Math.PI * (1 - j / n); return f.p(Math.cos(a) * r, VS + Math.sin(a) * r, d); }; g.quad(q(i + 1, d1), q(i, d1), q(i, d0), q(i + 1, d0)); } } // (the steps between the bands)
    if (hi) for (let i = 0; i < 64; i++) { const a = Math.PI * ((i + 0.5) / 64), c = Math.cos(a), s = Math.sin(a), q = (r: number, e: number, d: number): V3 => f.p(c * r - s * e, VS + s * r + c * e, d); if (Math.abs(a - Math.PI / 2) < 0.1) continue; g.use(S.trim); g.quad(q(4.25, 0.03, 0.245), q(4.25, -0.03, 0.245), q(4.34, -0.085, 0.29), q(4.34, 0.085, 0.29)); g.face3(q(4.34, 0.085, 0.29), q(4.34, -0.085, 0.29), q(4.42, 0, 0.25)); }
    // console over the keystone; the winged figure on it is a statue
    const N = 12, prof: V2[] = Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return [0.3 + 0.22 * t + 0.07 * Math.sin(t * Math.PI * 2 + 2.6), 12.1 + 1.72 * t]; }), w = (v: number): number => lerp(0.34, 0.47, (v - 12.1) / 1.72); g.use(S.trim); for (let i = 0; i < N; i++) { const [d0, v0] = prof[i]!, [d1, v1] = prof[i + 1]!; g.quad(f.p(-w(v0), v0, d0), f.p(w(v0), v0, d0), f.p(w(v1), v1, d1), f.p(-w(v1), v1, d1)); for (const s of [-1, 1]) { const a = f.p(s * w(v0), v0, d0), b = f.p(s * w(v1), v1, d1), c = f.p(s * w(v1), v1, 0), e = f.p(s * w(v0), v0, 0); if (s > 0) g.quad(a, e, c, b); else g.quad(e, a, b, c); } }
    g.quad(f.p(-0.34, 12.1, 0), f.p(0.34, 12.1, 0), f.p(0.34, 12.1, prof[0]![0]), f.p(-0.34, 12.1, prof[0]![0])); slab(g, f, -0.6, 13.82, 0.6, 14.0, 0, 0.68); if (hi) for (const s of [-1, 1]) for (const [v, r] of [[13.52, 0.26], [12.36, 0.19]] as const) { const d = v > 13 ? 0.32 : 0.2; g.cylinder(f.p(s * w(v), v, d), f.p(s * (w(v) + 0.05), v, d), r, r * 0.92, 18, 'top'); g.cylinder(f.p(s * (w(v) + 0.05), v, d), f.p(s * (w(v) + 0.09), v, d), r * 0.45, r * 0.3, 12, 'top'); }
    if (hi) for (const s of [-1, 1]) { // plinth under the archivolt's foot
      g.use(S.trim); slab(g, f, Math.min(s * R, s * 4.6), VS - 0.02, Math.max(s * R, s * 4.6), VS + 0.001, 0, 0.26); }
  }
  for (const s of [-1, 1] as const) {
    const f = new Face([s * HW, 0, 0], 0, -s, 1), j = new Face([s * R, 0, 0], 0, s, 1); ashlar(g, f, -HD, 0.9, HD, Y.arch, hi, { seed: 21 + s }); ashlar(g, f, -2.9, 0.9, 2.9, Y.arch, hi, { seed: 31 + s, d: 0.3 }); g.use(S.wall); edges(g, f, -2.9, 0.9, 2.9, Y.arch, 0, 0.3); ashlar(g, j, -HD, 0.9, HD, 8.42, hi, { seed: 41 + s }); g.use(S.wall); g.quad(j.p(-HD, 8.4), j.p(HD, 8.4), j.p(HD, VS), j.p(-HD, VS));
    const x0 = Math.min(s * R, s * HW), x1 = Math.max(s * R, s * HW); course(g, ringRect(x0, -HD, x1, HD), true, [[0.3, -0.4], [0.3, 0.62], [0.26, 0.7], [0.18, 0.76], [0.1, 0.86], [0, 0.92]], 0, S.trim);
    course(g, s > 0 ? [4.62, -HD, R, -HD, R, HD, 4.62, HD] : [-4.62, HD, -R, HD, -R, -HD, -4.62, -HD], false, [[0, 0], [0.05, 0.02], [0.05, 0.16], [0.1, 0.18], [0.1, 0.34], [0.2, 0.44], [0.3, 0.5], [0.3, 0.62], [0.35, 0.66], [0.35, 0.7], [0, 0.7]], 8.4, S.trim);
    // in the passage: a door under a hood, a tablet of bronze
    g.use(S.trim); slab(g, j, -0.86, 0.9, -0.62, 3.2, 0, 0.1); slab(g, j, 0.62, 0.9, 0.86, 3.2, 0, 0.1); slab(g, j, -0.86, 3.2, 0.86, 3.46, 0, 0.12); slab(g, j, -1.02, 3.46, 1.02, 3.66, 0, 0.34); g.use(S.door); slab(g, j, -0.62, 0.02, 0.62, 3.2, 0, 0.03); if (hi) { g.use(S.iron); for (const v of [0.5, 1.5, 2.4]) slab(g, j, -0.5, v, 0.5, v + 0.62, 0.03, 0.045); } g.use(S.bronze); slab(g, j, -0.52, 4.05, 0.52, 5.35, 0, 0.05); g.use(S.trim); for (const [a, b, c, d] of [[-0.62, 3.95, 0.62, 4.05], [-0.62, 5.35, 0.62, 5.45], [-0.62, 4.05, -0.52, 5.35], [0.52, 4.05, 0.62, 5.35]] as const) slab(g, j, a, b, c, d, 0, 0.07);
    // entablature: it breaks forward over the columns
    const path = sideOf(QUARTER, s); course(g, path, false, [[0, 0], [0.03, 0], [0.03, 0.3], [0.07, 0.31], [0.07, 0.6], [0.16, 0.7], [0.16, 0.8], [0, 0.8]], Y.arch, S.pale); course(g, path, false, [[0, 0], [0, 0.96]], Y.frieze, S.wall);
    g.use(S.trim); for (const q of [-1, 1]) { const a: V2 = [Math.min(s * 5.32, s * 7.0), Math.max(s * 5.32, s * 7.0)], z: V2 = [Math.min(q * 3.8, q * 5.75), Math.max(q * 3.8, q * 5.75)]; g.cap(ringRect(a[0], z[0], a[1], z[1]), Y.arch, false); }
    // detached columns
    for (const q of [-1, 1]) { const x = s * CX, z = q * CZ; g.use(S.trim); g.box(x, 0.4, z, 1.72, 1.0, 1.72); if (hi) sweep(g, ringRect(x - 0.86, z - 0.86, x + 0.86, z + 0.86), true, [[0, 0], [0, 0.02], [-0.07, 0.1], [-0.07, 0.32], [-0.02, 0.36], [-0.02, 0.42], [-0.86, 0.42]], 0.88); else g.box(x, 1.09, z, 1.6, 0.42, 1.6); base(g, x, z, 1.3, 0.525, 0.72, hi); shaft(g, x, z, 2.02, Y.cap + 0.02, 0.525, 0.485, hi, 6); }
  }
  const ring = whole(QUARTER); if (hi) { course(g, ring, true, [[0, 0], [0.05, 0], [0.05, 0.03], [0.11, 0.09], [0.17, 0.22], [0.2, 0.24], [0.2, 0.52]], Y.bed, S.trim); g.use(S.trim); eggs(g, ring, true, Y.bed + 0.025, 0.09, 0.21, 0.29); dentils(g, ring, true, Y.bed + 0.27, 0.2, 0.165, 0.21, 0.13, 0.29); }
  course(g, ring, true, hi ? [[0.2, 0], [0.36, 0], [0.38, 0.04], [0.8, 0.07], [0.8, 0.29], [0.84, 0.31], [0.87, 0.39], [0.95, 0.45], [0.95, 0.5], [0.9, 0.51], [0, 0.55]] : [[0, -0.52], [0.34, 0], [0.8, 0.05], [0.95, 0.48], [0, 0.55]], Y.bed + 0.5, S.pale); g.use(S.lead); g.cap(ringRect(-7.9, -3.8, 7.9, 3.8), Y.top + 0.03);
}

/** Dots of the inscription: three-cornered, as they were cut. */
const dot = (g: Geo, f: Face, u: number, v: number, h: number, d: number): void => { g.use(S.cut); g.face3(f.p(u - h * 0.13, v + h * 0.62, d), f.p(u, v + h * 0.34, d), f.p(u + h * 0.13, v + h * 0.62, d)); };
function attic(g: Geo, hi: boolean): void {
  const ring = whole(ATTIC); course(g, ring, true, [[0.16, 0], [0.16, 0.6], [0.12, 0.66], [0.06, 0.72], [0.05, 0.84], [0, 0.88]], Y.top, S.pale); for (const [i, f] of Face.ring(ring).entries()) ashlar(g, f, 0, Y.attic, f.len, Y.crown, hi, { course: 0.65, len: 1.5, seed: 50 + i });
  course(g, ring, true, hi ? [[0, 0], [0.06, 0.02], [0.1, 0.1], [0.12, 0.12], [0.27, 0.17], [0.27, 0.28], [0.31, 0.31], [0.36, 0.39], [0.36, 0.42], [-0.1, 0.44]] : [[0, 0], [0.36, 0.35], [-0.1, 0.44]], Y.crown, S.pale); course(g, ring, true, [[-0.1, 0], [-0.1, 0.58], [-0.05, 0.6], [-0.05, 0.65], [-0.12, 0.66]], Y.lead, S.lead); if (hi) { g.use(S.soot); for (const [x, z, ux, uz] of ring.length ? seams(ring) : []) g.quad([x - uz * -0.095 - ux * 0.012, Y.lead + 0.02, z + ux * -0.095 - uz * 0.012], [x - uz * -0.095 + ux * 0.012, Y.lead + 0.02, z + ux * -0.095 + uz * 0.012], [x - uz * -0.095 + ux * 0.012, Y.lead + 0.58, z + ux * -0.095 + uz * 0.012], [x - uz * -0.095 - ux * 0.012, Y.lead + 0.58, z + ux * -0.095 - uz * 0.012]); }
  g.use(S.lead); g.cap(ring, Y.parapet); const f = new Face([0, 0, -3.15], -1, 0, 1); g.use(S.warm); boss(g, f, rect(-4.62, 15.92, 4.62, 17.09), 0, 0.035);
  // the two lines of the inscription, set to one width
  const H = 0.46, D = 0.039, lines: [string[], number][] = [[['CANADIAN', 'NATIONAL'], 16.56], [['1879', 'EXHIBITION', '1927'], 15.98]]; for (const [words, v] of lines) { const gapW = 0.27, own = words.reduce((n, w) => n + lettersWidth('roman', w, H, 0.06), 0), full = 7.55, sx = (full - gapW * (words.length - 1) - 0.5) / own; let u = -full / 2; dot(g, f, u, v, H, D); u += 0.25; for (const [i, w] of words.entries()) { const L = lettersWidth('roman', w, H, 0.06, sx); if (hi) letters(g, f, 'roman', w, u, v, H, { d: D, sx, track: 0.06, face: S.cut }); else { g.use(S.cut); slab(g, f, u, v + H * 0.3, u + L, v + H * 0.7, 0.03, D); } u += L; dot(g, f, u + (i < words.length - 1 ? gapW / 2 : 0.25), v, H, D); u += gapW; } }
  // block with the band of waves on it, lower ones for the sea horses
  for (const [w, h, d, m] of [[2.8, 0.5, 2.72, S.trim], [4.06, 0.14, 2.72, S.trim]] as const) { g.use(m); g.box(0, Y.parapet + h / 2, 0, w * 2, h, d * 2, 'y'); } for (const s of [-1, 1]) for (const q of [-1, 1]) { g.use(S.carved); g.box(s * CX, Y.top + 0.4, q * CZ, 1.15, 0.8, 1.05, 'y'); }
}
const seams = (ring: number[]): [number, number, number, number][] => { const o: [number, number, number, number][] = []; for (const f of Face.ring(ring)) for (let u = 1.2; u < f.len - 0.4; u += 1.45) { const p = f.p(u, 0); o.push([p[0], p[2], f.ux, f.uz]); } return o; };

/** One colonnade, the southern: pier, nine columns, pier, with its railing and its flags. */
function colonnade(g: Geo, hi: boolean, flags: (x: number, y: number, z: number) => void): void {
  const { x0, step, n, r, end, y0, y1, y2, y3, y4 } = COL; for (const [a, b] of [[HW, 8.8], [33.35, end + 0.3]] as const) { for (const f of Face.ring(ringRect(a, -0.72, b, 0.72))) ashlar(g, f, 0, 0.7, f.len, y0, hi, { seed: a, len: 1.1 }); course(g, ringRect(a, -0.72, b, 0.72), true, [[0.12, -0.4], [0.12, 0.5], [0.06, 0.62], [0, 0.72]], 0, S.trim); course(g, ringRect(a, -0.72, b, 0.72), true, [[0, 0], [0.07, 0.03], [0.07, 0.1], [0.16, 0.2], [0.16, 0.3], [-0.3, 0.3]], y0 - 0.3, S.trim); }
  const paths = [[end, -0.5, HW, -0.5], [HW, 0.5, end, 0.5]]; for (const [i, p] of paths.entries()) {
    course(g, p, false, [[-0.05, 0], [0, 0], [0, 0.24], [0.04, 0.25], [0.04, 0.42], [0.1, 0.48], [0.1, 0.5], [0, 0.5]], y0, S.trim); const f = Face.from(p[0]!, p[1]!, p[2]!, p[3]!); ashlar(g, f, 0, y1, f.len, y2, hi, { course: 0.9, len: 2.8, seed: 70 + i });
    course(g, p, false, [[0, 0], [0.05, 0.02], [0.08, 0.08], [0.1, 0.09], [0.1, 0.24], [0.26, 0.26], [0.42, 0.28], [0.42, 0.4], [0.5, 0.48], [0.5, 0.52], [-0.05, 0.54]], y2, S.trim); if (hi) { g.use(S.trim); dentils(g, p, false, y2 + 0.1, 0.1, 0.14, 0.14, 0.09, 0.27); }
    ashlar(g, new Face(f.p(0, 0, -0.05), f.ux, f.uz, f.len), 0, y3, f.len, y4 - 0.1, hi, { course: 0.48, len: 2.8, seed: 80 + i, mat: S.trim }); course(g, p, false, [[-0.05, 0], [0, 0.02], [0, 0.1], [-0.5, 0.11]], y4 - 0.1, S.trim); if (hi) for (let k = 0; k < n; k++) { const c = f.p(Math.abs(p[0]! - (x0 + k * step)), (y1 + y2) / 2, 0), e: V3 = [c[0], c[1], c[2] + f.nz * 0.05]; g.use(S.trim); g.cylinder(c, e, 0.29, 0.29, 24, 'top'); }
  }
  g.use(S.wall); g.cap(ringRect(HW, -0.55, end, 0.55), y0, false); const top = y4 + 0.35;
  for (let i = 0; i < n; i++) { const x = x0 + i * step; doric(g, x, 0, 0, y0, r, hi); g.use(S.grey); g.box(x, y4 + 0.17, 0, 0.65, 0.36, 0.65, 'y'); g.use(S.pole); g.cylinder([x, top, 0], [x, top + 4.85, 0], hi ? 0.05 : 0.07, 0.03, hi ? 8 : 4, false); if (hi) g.ellipsoid([x, top + 4.92, 0], [0.09, 0.09, 0.09], 10, 6); flags(x, top + 4.85 - 1.0, 0); }
  for (let i = -1; i < n; i++) { const a = i < 0 ? 8.8 : x0 + i * step + r + 0.02, b = i === n - 1 ? 33.35 : x0 + (i + 1) * step - r - 0.02; ironwork(g, [a, 0], [b, 0], 0, 2.35, i > 0 && i < n - 1, hi); }
}

/** Longest flat piece of a curved wall. */
const BEND = 0.55;
/** Point of a pylon at the angle `a` from the colonnade and the distance r from the middle of its curve. */
const at = (a: number, r: number): V2 => [PY.cx + Math.sin(a) * r, PY.cz + Math.cos(a) * r];
/** Plan of a pylon, drawn in by `d`; its hollow front comes first. */
const pylonRing = (d: number, n: number, a0 = 0, a1 = PY.a): number[] => [...Array.from({ length: n + 1 }, (_, i) => at(lerp(a1, a0, i / n), PY.r0 + d)), ...Array.from({ length: n + 1 }, (_, i) => at(lerp(a0, a1, i / n), PY.r1 - d))].flat();
function pylon(g: Geo, hi: boolean): void {
  const n = hi ? 14 : 5, L = PY.r0 * PY.a, M = PY.r1 * PY.a, ring = pylonRing(0, n), hollow = (d0 = 0): Sheet => ({ p: (u, v, d = 0) => { const q = at(PY.a - u / PY.r0, PY.r0 + d0 - d); return [q[0], v, q[1]]; } }), round = (d0 = 0): Sheet => ({ p: (u, v, d = 0) => { const q = at(u / PY.r1, PY.r1 - d0 + d); return [q[0], v, q[1]]; } });
  const ends = (d: number, a0 = 0, a1 = PY.a): Face[] => [[at(a0, PY.r0 + d), at(a0, PY.r1 - d)], [at(a1, PY.r1 - d), at(a1, PY.r0 + d)]].map(([p, q]) => Face.from(p![0], p![1], q![0], q![1]));
  ashlar(g, hollow(), 0, 0.8, L, 8.15, hi, { seed: 101, len: 1.25, bend: BEND }); ashlar(g, round(), 0, 0.8, M, 8.15, hi, { seed: 102, len: 1.5, bend: BEND }); for (const [i, f] of ends(0).entries()) ashlar(g, f, 0, 0.8, f.len, 8.15, hi, { seed: 103 + i }); for (const u of [0, L - 1.8]) { ashlar(g, hollow(), u, 0.8, u + 1.8, 8.15, hi, { seed: 107 + u, d: 0.24, len: 0.9, bend: BEND }); g.use(S.wall); edges(g, hollow(), u, 0, u + 1.8, 9.1, 0, 0.24); }
  course(g, ring, true, [[0.2, -0.4], [0.2, 0.55], [0.12, 0.68], [0, 0.82]], 0, S.trim); course(g, ring, true, [[0, 0], [0.26, 0.02], [0.26, 0.12], [0.3, 0.16], [0.3, 0.22], [0, 0.24]], 8.12, S.trim); ashlar(g, hollow(), 0, 8.36, L, 9.1, hi, { course: 0.74, len: 2, seed: 111, d: 0.02, bend: BEND }); ashlar(g, round(), 0, 8.36, M, 9.1, hi, { course: 0.74, len: 2, seed: 112, bend: BEND }); for (const [i, f] of ends(0).entries()) ashlar(g, f, 0, 8.36, f.len, 9.1, hi, { course: 0.74, seed: 113 + i });
  course(g, ring, true, [[0, 0], [0.1, 0.03], [0.1, 0.24], [0.3, 0.27], [0.46, 0.29], [0.46, 0.41], [0.55, 0.49], [0.55, 0.53], [-0.6, 0.55]], 9.1, S.trim); if (hi) { g.use(S.trim); dentils(g, ring, true, 9.21, 0.1, 0.14, 0.14, 0.1, 0.27); }
  // attic: set back, with blocks at its ends
  const D = 0.42, a0 = 0.05, a1 = PY.a - 0.05, ring2 = pylonRing(D, n, a0, a1), sub = (f: Sheet, u0: number): Sheet => ({ p: (u, v, d) => f.p(u + u0, v, d) }); ashlar(g, hollow(D), 0.5, 9.95, L - 0.5, 11.25, hi, { course: 0.65, seed: 121, bend: BEND }); ashlar(g, round(D), 0.65, 9.95, M - 0.65, 11.25, hi, { course: 0.65, seed: 122, bend: BEND }); for (const [i, f] of ends(D, a0, a1).entries()) ashlar(g, f, 0, 9.95, f.len, 11.25, hi, { course: 0.65, seed: 123 + i });
  for (const u of [0.5, L - 2.3]) { ashlar(g, sub(hollow(D), u), 0, 9.65, 1.8, 11.25, hi, { course: 0.65, seed: 127 + u, d: 0.16, len: 0.9, bend: BEND }); g.use(S.wall); edges(g, hollow(D), u, 9.65, u + 1.8, 11.25, 0, 0.16); } course(g, ring2, true, [[0.12, 0], [0.12, 0.2], [0.05, 0.3], [0, 0.32]], 9.64, S.pale); course(g, ring2, true, [[0, 0], [0.18, 0.05], [0.2, 0.12], [0.3, 0.16], [0.3, 0.25], [-0.05, 0.27]], 11.22, S.pale); g.use(S.lead); g.cap(ring2, 11.5);
  // between the figures: a block with a cap of lead behind the arms, a fluted column on either side of them
  const [tx, tz] = at(PY.a / 2, 11.35), top = new Geo(); top.use(S.lead); top.box(0, 11.62, 0.25, 5.3, 0.26, 1.9, 'y'); top.use(S.wall); top.box(0, 12.8, 0.62, 3.5, 2.2, 1.1, 'y'); for (const s of [-1, 1]) top.box(s * 1.55, 12.8, 0.05, 0.3, 2.2, 0.2, 'y'); top.use(S.lead); top.box(0, 13.97, 0.58, 3.66, 0.14, 1.35);
  for (const s of [-1, 1]) { const x = s * 1.14, z = -0.42; top.use(S.trim); top.box(x, 11.9, z, 0.5, 0.36, 0.5, 'y'); if (hi) { const F = 14; for (const [b, t, tw] of [[12.08, 12.75, 0], [12.95, 14.3, 1]] as const) for (let k = 0; k < F; k++) { const a = (k / F) * TAU, e = TAU / F, q = (w: number, y: number, r: number): V3 => [x + Math.cos(a + w) * r, y, z + Math.sin(a + w) * r]; top.quad(q(e * 0.62, b, 0.2), q(0, b, 0.2), q(0, t, 0.185), q(e * 0.62, t, 0.185)); top.quad(q(e, b, 0.165), q(e * 0.62, b, 0.2), q(e * 0.62, t, 0.185), q(e, t, 0.15)); if (tw) continue; } top.lathe(x, z, [[0.2, 12.73], [0.235, 12.76], [0.235, 12.94], [0.2, 12.97]], 20); top.lathe(x, z, [[0.18, 14.28], [0.21, 14.3], [0.2, 14.36], [0.24, 14.5], [0.3, 14.56]], 20); } else top.cylinder([x, 12.08, z], [x, 14.5, z], 0.2, 0.2, 8, false); top.box(x, 14.63, z, 0.6, 0.14, 0.6); }
  g.append(top, m4.trs([tx, 0, tz], PY.a / 2)); fountain(g, hi);
}
const FOUNT = { r: 2.85, wall: 0.3, y0: 0.18, y1: 1.1, bowl: 1.35, bowlY: 0.8, bowlZ: -1.25 } as const;
function fountain(g: Geo, hi: boolean): void {
  const f = new Geo(), n = hi ? 10 : 6, half = (r: number, back = 0.35): number[] => [...Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (i / n); return [Math.cos(a) * r, -Math.sin(a) * r * 0.86] as V2; }), [-r, back] as V2, [r, back] as V2].flat().reduce<number[]>((o, v) => (o.push(v), o), []);
  const flip = (r: number[]): number[] => { const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; }, area = (r: number[]): number => { let s = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; s += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return s; }, ring = (r: number, b?: number): number[] => { const q = half(r, b); return area(q) > 0 ? flip(q) : q; };
  course(f, ring(4.25, 0.6), true, [[0, -0.4], [0, 0.15], [-0.03, 0.18], [-0.28, 0.18]], 0, S.trim); f.use(PAVE); f.cap(ring(3.98, 0.6), 0.176); const { r, wall, y0, y1 } = FOUNT;
  course(f, ring(r), true, [[0.12, 0], [0.12, 0.14], [0.02, 0.2], [0, 0.24], [0, 0.7], [0.03, 0.72], [0.1, 0.8], [0.1, 0.92], [-wall, 0.92], [-wall, 0.2]], y0, S.trim); f.use(POOL); f.cap(ring(r - wall + 0.02), y1 - 0.14);
  if (hi) { const q = Face.ring(ring(r)).filter((e) => e.len < 1.6 && e.nz < 0.2); for (const [i, e] of q.entries()) { f.use(S.trim); if (i % 3 !== 1) slab(f, e, e.len * 0.5 - 0.17, y0 + 0.24, e.len * 0.5 + 0.17, y0 + 0.7, 0, 0.05, 'b'); } }
  f.use(S.trim); f.box(0, 0.5, FOUNT.bowlZ, 1.5, 0.66, 1.4, 'y');
  if (hi) { // threads of water from the rim of the bowl into the basin, one from the lion's mouth
    const R0 = 0.77 * FOUNT.bowl, yb = FOUNT.bowlY + 1.55 * FOUNT.bowl, thread = (a: V3, b: V3, w: number, drop: number): void => { const N = 5; for (let i = 0; i < N; i++) { const p = (t: number): V3 => [lerp(a[0], b[0], t), a[1] + (b[1] - a[1]) * (t * (1 - drop) + t * t * drop), lerp(a[2], b[2], t)], A = p(i / N), B = p((i + 1) / N), L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = (-(b[2] - a[2]) / L) * w, sz = ((b[0] - a[0]) / L) * w, uv: [V2, V2, V2, V2] = [[0, 0.12 + i * 0.09], [1, 0.12 + i * 0.09], [1, 0.21 + i * 0.09], [0, 0.21 + i * 0.09]]; f.quad([A[0] - sx, A[1], A[2] - sz], [A[0] + sx, A[1], A[2] + sz], [B[0] + sx, B[1], B[2] + sz], [B[0] - sx, B[1], B[2] - sz], uv); } };
    f.beginPart(ride({ how: 'warm', pivot: [0, 0, 0] })); f.use(WATER); for (let i = 0; i < 9; i++) { const a = Math.PI * (-0.05 + (1.1 * i) / 8 + 0.03 * Math.sin(i * 5)), c = Math.cos(a), s = -Math.sin(a); thread([c * R0, yb - 0.02, FOUNT.bowlZ + s * R0], [c * (R0 + 0.1), y1 - 0.13, FOUNT.bowlZ + s * (R0 + 0.1)], 0.026, 0.6); } // (drips from the bowl)
    for (let i = 0; i < 46; i++) { // the ring of jets that leap from the foot of the bowl outwards into the basin
      const a = Math.PI * (-0.1 + (1.2 * i) / 45), c = Math.cos(a), s = -Math.sin(a), out = s < -0.2 ? 0.96 : 1.12, N = 7, P = (t: number): V3 => { const q = 0.8 + out * t, y = y1 - 0.02 + 1.75 * t * (1 - t) * (0.95 + 0.1 * Math.sin(i * 2.7)) - 0.11 * t; return [c * q, y, FOUNT.bowlZ + s * q]; }, w = 0.034;
      for (let k = 0; k < N; k++) { const A = P(k / N), B = P((k + 1) / N), v0 = 0.1 + k * 0.075; const uv: [V2, V2, V2, V2] = [[0, v0], [1, v0], [1, v0 + 0.075], [0, v0 + 0.075]], h = 0.03; f.quad([A[0] + s * w, A[1], A[2] - c * w], [A[0] - s * w, A[1], A[2] + c * w], [B[0] - s * w, B[1], B[2] + c * w], [B[0] + s * w, B[1], B[2] - c * w], uv); f.quad([A[0], A[1] - h, A[2]], [A[0], A[1] + h, A[2]], [B[0], B[1] + h, B[2]], [B[0], B[1] - h, B[2]], uv); f.quad([B[0], B[1] - h, B[2]], [B[0], B[1] + h, B[2]], [A[0], A[1] + h, A[2]], [A[0], A[1] - h, A[2]], uv); } }
    thread([0, 4.14, -0.3], [0, yb - 0.02, -0.78], 0.07, 0.7); f.endPart();
  }
  const [x, z] = at(PY.a / 2, PY.r0); g.append(f, m4.trs([x, 0, z], PY.a / 2));
}

/** The statues, in the axes of the model: which, where, turned by, how large. */
function statues(): StatueAt[] {
  const l: StatueAt[] = [], add = (item: string, x: number, y: number, z: number, yaw = 0, s = 1, mat: number = S.carved, mirror = false, pitch = 0, h = s): void => { l.push({ item, x, y: y + UP, z, yaw, s, mat, mirror, pitch, h }); }, P = Y.parapet, DECK = P + 3.0;
  add('vessel', 0, P - 0.1, 0); for (const item of ['victory', 'head']) add(item, 0, DECK, 0.05, 0, 1.34, S.victory); add('rower', -1.32, P + 1.28, -0.5, Math.PI, 1, S.white); add('rower', 1.32, P + 1.28, -0.5, Math.PI, 1, S.white, true);
  for (const q of [1, -1]) { const yaw = q > 0 ? 0 : Math.PI; add('seahorse', q * 3.15, P + 0.02, q * -2.3, yaw, 0.85, S.white); add('seahorse', q * -3.15, P + 0.02, q * -2.3, yaw, 0.85, S.white, true); } // (a pair to the front and the same pair to the back)
  for (const q of [0, 1]) { const s = q ? -1 : 1, yaw = q * Math.PI; for (const [item, x] of [['bees', s * CX], ['plenty', -s * CX]] as const) add(item, x, Y.top + 0.8, -s * CZ, yaw, 0.82, S.carved, false, 0, 1); add('keystone', 0, 12.2, -s * (HD + 0.44), yaw, 1.1); for (const e of [-1, 1]) add('capital', e * CX, Y.cap, -s * CZ, 0, 1, S.white); }
  const { n, m, a0 } = COFFERS, da = (Math.PI - 2 * a0) / n, dw = (HD * 2 - 0.5) / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const t = a0 + (i + 0.5) * da, r = R + 0.19; add('rosette', Math.cos(t) * r, VS + Math.sin(t) * r, -HD + 0.25 + (j + 0.5) * dw, Math.PI / 2, 0.95, S.carved, false, -t); }
  for (const s of [1, -1]) { const a = PY.a / 2, put = (item: string, u: number, y: number, r: number, k: number, mat: number, mirror = false): void => { const [x, z] = at(a, r), c = Math.cos(a), q = Math.sin(a); add(item, s * (x + u * c), y, z - u * q, s * a, k, mat, mirror); }; // (u to the south on the southern pylon, to the north on the other)
    put('crest', 0, 11.75, 11.22, 1.14, S.carved); put('sheaf', s * 1.52, 11.75, 11.3, 1.1, S.white); put('smith', -s * 1.52, 11.75, 11.3, 1.1, S.white, true); put('lionhead', 0, 0.68, PY.r0 - FOUNT.r * 0.86 + 0.03, 0.62, S.carved); put('carriers', 0, FOUNT.bowlY, PY.r0 + FOUNT.bowlZ, FOUNT.bowl, S.rust); put('lionhead', 0, 4.3, PY.r0 - 0.08, 1, S.carved); for (const e of [-1, 1]) put('rockwork', e * 1.78, 1.5, PY.r0 - 0.16, 1, S.carved); }
  return l;
}

/** Things on the plaza: rows of steel posts along the way through the arch, blocks of granite to sit on in a wide bow, two tall poles, troughs with cedars. */
const POSTS: V2[] = [-1, 1].flatMap((s) => Array.from({ length: 12 }, (_, i): V2 => [s * 6.1, -7.2 - i * 1.2])), SEATS: V2[] = [[34.2, -11.1], [28.2, -13.6], [22.3, -16.5], [16, -18.4], [10.4, -20.8]].flatMap(([x, z]): V2[] => [[x!, z!], [-x!, z!]]), POLES: V2[] = [[23.2, -19.7], [-21.4, -19]], TROUGHS: V2[] = [[-4.1, -9], [0, -9], [4.1, -9]];
/** Paving of the square, after photographs from both sides: stripes along the gates, dark and buff in turn, crossed by pale bands that fan out from the columns; outside the two rows of seats buff and grey stripes that
 * run along those rows. FIELD is the square as it lies in streets.json. */
const STRIPE = 1.3, FIELD: number[] = [-42.6, -4.4, -42.6, -15.4, -39.5, -15.5, -39.7, -19.5, -42.7, -19.7, -42.7, -30.6, -6.7, -26.2, -4.1, -24.5, -3.4, -23.5, 6.8, -22.9, 8.1, -24, 9.9, -24.9, 11.7, -25.3, 13.9, -25.4, 20.7, -26.2, 32.2, -28.7, 38.5, -28.5, 40.3, -28, 43.4, -25.8, 43.3, -23.8, 39.4, -23.8, 39.9, -9, 43.2, -6.6, 42.2, -4.9, 40.6, -5.1, 38.5, -4.2, 37.8, -2.2, 37.6, -0.78, -37.6, -0.78, -37.8, -3.8, -39.8, -4.6];
/** What of a ring lies where a*x + b*z <= c. */
function cut(r: number[], a: number, b: number, c: number): number[] { const o: number[] = [], n = r.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, x = r[i]!, z = r[i + 1]!, p = r[j]!, q = r[j + 1]!, d = a * x + b * z - c, e = a * p + b * q - c; if (d <= 0) o.push(x, z); if (d <= 0 !== e <= 0) { const t = d / (d - e); o.push(x + (p - x) * t, z + (q - z) * t); } } return o; }
function paving(g: Geo, hi: boolean): void {
  const lay = (r: number[], m: number): void => { if (r.length > 5) { g.use(m); g.cap(r, 0.006); } }; if (!hi) return lay(FIELD, GREY);
  const K = 0.395, D = 24.6, L = Math.hypot(1, K), F = 100, wide = 0.6; // the rows of seats: z = K |x| - D; the pale bands meet F metres behind the gates
  for (const s of [-1, 1]) {
    const half = cut(FIELD, -s, 0, 0), to = (r: number[], d: number): number[] => cut(r, (K * s) / L, -1 / L, d + D / L), from = (r: number[], d: number): number[] => cut(r, (-K * s) / L, 1 / L, -d - D / L); // (up to d metres beyond the row of seats, from there on)
    const inner = to(half, -0.3), left = (r: number[], b: number, w: number): number[] => cut(r, s, b / F, b + w), right = (r: number[], b: number, w: number): number[] => cut(r, -s, -b / F, -b - w), at = [0, ...SEATS.filter(([x]) => x * s > 0).map(([x, z]) => (Math.abs(x) * F) / (F - z)).sort((a, b) => a - b), 80];
    for (let k = 0; k + 1 < at.length; k++) { const strip = left(right(inner, at[k]!, k ? wide : 0), at[k + 1]!, -wide); for (let i = 0; i < 20 && strip.length > 5; i++) lay(cut(cut(strip, 0, 1, -0.78 - i * STRIPE), 0, -1, 0.78 + (i + 1) * STRIPE), i % 2 ? DARK : BUFF); if (k) lay(left(right(inner, at[k]!, -wide), at[k]!, wide), PALE); }
    lay(to(from(half, -0.3), 0.3), PALE); for (let i = 0; i < 26; i++) lay(to(from(half, 0.3 + i * 1.4), 0.3 + (i + 1) * 1.4), i % 2 ? GREY : BUFF);
  }
}
/** Foot of a tall pole: an eight-sided trough, a pedestal with a carved panel on every side, a fluted foot of cast iron, floodlights on arms. */
function mast(g: Geo, x: number, z: number, hi: boolean): void {
  g.use(S.wall); g.lathe(x, z, [[1.02, -0.05], [1.2, 0.3], [1.22, 0.4], [1.06, 0.44], [0.98, 0.3], [0.5, 0.3]], 8); const at = ringRect(x - 0.47, z - 0.47, x + 0.47, z + 0.47); course(g, at, true, [[0.3, 0.3], [0.27, 0.42], [0.06, 0.78], [0, 0.8], [0, 1.66], [0.1, 1.7], [0.11, 1.84], [-0.2, 1.9]], 0, S.wall); g.cap(ringRect(x - 0.3, z - 0.3, x + 0.3, z + 0.3), 1.9);
  if (hi) for (const f of Face.ring(at)) { g.use(S.trim); for (const [a, b, c, d] of [[0.1, 0.88, 0.84, 0.93], [0.1, 1.55, 0.84, 1.6], [0.1, 0.93, 0.15, 1.55], [0.79, 0.93, 0.84, 1.55]] as const) slab(g, f, a, b, c, d, 0, 0.03, 'b'); }
  g.use(S.pole); g.lathe(x, z, [[0.36, 1.9], [0.36, 2.0], [0.27, 2.05], [0.34, 2.3], [0.37, 2.42], [0.33, 2.5], [0.18, 2.54], [0.18, 2.64], [0.13, 2.68]], hi ? 20 : 8); if (!hi) return; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.cylinder([x + Math.cos(a) * 0.285, 2.06, z + Math.sin(a) * 0.285], [x + Math.cos(a) * 0.35, 2.32, z + Math.sin(a) * 0.35], 0.022, 0.028, 5, false); }
  for (const [a, y] of [[-0.6, 3.05], [0.6, 3.05], [1.9, 3.05], [0.2, 4.1]] as const) { const c = Math.sin(a), s = Math.cos(a), b = new Geo(); g.use(S.steel); g.cylinder([x, y - 0.12, z], [x + c * 0.42, y - 0.12, z + s * 0.42], 0.025, 0.025, 6); b.use(S.pole); b.bevelBox(0, 0, 0, 0.42, 0.3, 0.2, 0.02); b.use(POOL); b.box(0, 0, 0.103, 0.36, 0.24, 0.006); g.append(b, m4.mul(m4.trs([x + c * 0.5, y + 0.05, z + s * 0.5], a), m4.rotX(-0.35))); }
}
function plaza(g: Geo, hi: boolean, flags: (x: number, y: number, z: number) => void): void {
  paving(g, hi); for (let i = 0, z = -4.4; z < 7.9; i++, z += STRIPE) { const w = z > -4.5 && z < 4.2 ? R - 0.32 : 5.75, e = Math.min(8, z + STRIPE); g.use(i % 2 ? BUFF : DARK); g.quad([-w, 0.0065, e], [w, 0.0065, e], [w, 0.0065, z], [-w, 0.0065, z]); } // (the stripes go on through the arch)
  for (const [x, z] of POSTS) { g.use(S.steel); if (hi) g.lathe(x, z, [[0.11, -0.05], [0.11, 0.88], [0.1, 0.92], [0.02, 0.94]], 18); else g.cylinder([x, 0, z], [x, 0.93, z], 0.11, 0.11, 6, 'top'); }
  for (const [x, z] of SEATS) { const b = new Geo(); b.use(S.grey); b.bevelBox(0.25, 0.24, 0, 1.45, 0.52, 0.62, 0.012); b.use(S.soot); b.use(defineSeat); b.bevelBox(-0.72, 0.24, 0, 0.48, 0.52, 0.62, 0.012); g.append(b, m4.trs([x, 0, z], Math.sign(x) * -0.42)); }
  for (const [x, z] of POLES) { mast(g, x, z, hi); g.use(S.pole); g.cylinder([x, 2.3, z], [x, 17.8, z], 0.13, 0.055, hi ? 14 : 5, false); g.ellipsoid([x, 17.92, z], [0.15, 0.15, 0.15], hi ? 12 : 5, hi ? 8 : 3); flags(x, 15.8, z); }
  for (const [x, z] of TROUGHS) { g.use(S.pale); if (hi) g.bevelBox(x, 0.5, z, 2.0, 0.78, 1.0, 0.03); else g.box(x, 0.5, z, 2.0, 0.78, 1.0); g.use(S.wall); for (const q of [-1, 1]) g.box(x + q * 0.62, 0.06, z, 0.28, 0.14, 0.9); g.use(EARTH); g.cap(ringRect(x - 0.9, z - 0.4, x + 0.9, z + 0.4), 0.9); if (!hi) { g.use(CEDAR); g.ellipsoid([x, 1.9, z], [0.42, 1.1, 0.42], 6, 5); continue; }
    // a loose cedar, broad above, and petunias that hang over the rim
    g.use(CEDAR); for (let i = 0; i < 230; i++) { const a = i * 2.4, t = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) ** 0.85, r = (0.16 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8))) * (0.7 + 0.3 * Math.sin(i * 5.3)), y = 0.92 + t * 1.75, c = Math.cos(a), s = Math.sin(a), w = 0.085, up = 0.3 + 0.12 * Math.sin(i * 3.1); g.quad2([x + c * r * 0.35 - s * w, y - 0.12, z + s * r * 0.35 + c * w], [x + c * r * 0.35 + s * w, y - 0.12, z + s * r * 0.35 - c * w], [x + c * r * 1.05 + s * w * 0.3, y + up, z + s * r * 1.05 - c * w * 0.3], [x + c * r * 1.05 - s * w * 0.3, y + up, z + s * r * 1.05 + c * w * 0.3]); }
    for (let i = 0; i < 560; i++) { const a = i * 2.4, q = i / 560, e = Math.sqrt(q) * 1.16, n = 4, m = (Math.abs(Math.cos(a)) ** n + Math.abs(Math.sin(a)) ** n) ** (-1 / n), u = Math.cos(a) * m * e * 1.02, v = Math.sin(a) * m * e * 0.56, over = Math.max(0, e - 0.9), y = 1.06 + 0.1 * Math.sin(i * 3.3) - over * 2.4 * (0.5 + 0.5 * Math.sin(i * 1.9)) - 0.12 * e; if (e < 0.25) continue;
      g.use(i % 5 === 0 ? LEAF : (Math.sin(u * 3.1 + x) > 0.35 && i % 3) || i % 11 === 0 ? VIOLET : PETUNIA); const w = 0.055 + 0.02 * Math.sin(i * 7.7), b = i * 1.7, c = Math.cos(b) * w, s = Math.sin(b) * w, tip = 0.055; g.quad2([x + u - c, y - tip, z + v - s], [x + u + c, y - tip, z + v + s], [x + u + c * 0.9, y + tip, z + v + s * 0.9], [x + u - c * 0.9, y + tip, z + v - s * 0.9]); g.quad([x + u - w, y + 0.03, z + v + w], [x + u + w, y + 0.04, z + v + w], [x + u + w, y + 0.03, z + v - w], [x + u - w, y + 0.045, z + v - w]); } }
}
const DARK = defineMaterial('lm.pg.band.dark', { color: [0.215, 0.215, 0.22], rough: 0.8, tex: 'pavers_granite' }), PALE = defineMaterial('lm.pg.band.pale', { color: [0.56, 0.55, 0.52], rough: 0.8, tex: 'pavers_granite' }), BUFF = defineMaterial('lm.pg.band.buff', { color: [0.63, 0.555, 0.45], rough: 0.85, tex: 'pavers_granite' }), GREY = defineMaterial('lm.pg.band.grey', { color: [0.44, 0.405, 0.36], rough: 0.85, tex: 'pavers_granite' }), defineSeat = defineMaterial('lm.pg.seat', { color: [0.075, 0.08, 0.085], rough: 0.22, tex: 'granite' }), EARTH = defineMaterial('lm.pg.earth', { color: [0.16, 0.12, 0.09], rough: 1 }), CEDAR = defineMaterial('lm.pg.cedar', { color: [0.25, 0.35, 0.19], rough: 0.9, translucent: 0.2 }), LEAF = defineMaterial('lm.pg.leaf', { color: [0.2, 0.33, 0.12], rough: 0.8, translucent: 0.3 }), PETUNIA = defineMaterial('lm.pg.petunia', { color: [0.78, 0.05, 0.22], rough: 0.7, translucent: 0.3, noSnow: true }), VIOLET = defineMaterial('lm.pg.petunia.violet', { color: [0.42, 0.2, 0.62], rough: 0.7, translucent: 0.3, noSnow: true });

function build(): LandmarkBuild {
  const flagsAt: V3[] = [], make = (hi: boolean): Geo => { const g = new Geo(), wing = new Geo(), keep = (mirror: boolean) => (x: number, y: number, z: number): void => { if (hi) flagsAt.push([mirror ? -x : x, y + UP, z]); }; archBody(g, hi); vault(g, hi); attic(g, hi); colonnade(wing, hi, (x, y, z) => { keep(false)(x, y, z); keep(true)(x, y, z); }); pylon(wing, hi); g.append(wing); g.append(wing, m4.scale(-1, 1, 1)); plaza(g, hi, keep(false)); const o = new Geo().append(g, m4.translate(0, UP, 0)); return o; };
  const geo = make(true), far = make(false); for (const p of flagsAt) flag(geo, p, [1, 0], p[1] > 15.9 ? 1.5 : 0.95, 'canada'); const list = statues();
  const W = worldRing(X, Z, YAW), pier = (s: number): number[] => ringRect(Math.min(s * R, s * 8.8), -3.8, Math.max(s * R, s * 8.8), 3.8), ped = (x: number, z: number): number[] => ringRect(x - 0.86, z - 0.86, x + 0.86, z + 0.86), solid: number[][] = [], loose: [number, number, number][] = []; const put = (x: number, z: number, r: number): void => { const [a, b] = W([x, z]); loose.push([a!, b!, r]); };
  for (const s of [-1, 1]) { solid.push(W(pier(s)), W(ped(s * CX, -CZ)), W(ped(s * CX, CZ)), W(ringRect(Math.min(s * 8.7, s * 35.2), -0.1, Math.max(s * 8.7, s * 35.2), 0.1)), W(ringRect(Math.min(s * 33.2, s * 35.2), -0.84, Math.max(s * 33.2, s * 35.2), 0.84))); const m = (r: number[]): number[] => { if (s > 0) return r; const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(-r[i]!, r[i + 1]!); return o; }; solid.push(W(m(pylonRing(-0.15, 10)))); const [fx, fz] = at(PY.a / 2, PY.r0), c = Math.cos(PY.a / 2), q = Math.sin(PY.a / 2), bowl = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (i / 8), u = Math.cos(a) * 2.98, v = -Math.sin(a) * 2.6 + (i % 8 ? 0 : 0.4); return [fx + u * c + v * q, fz - u * q + v * c]; }).reverse().flat(); solid.push(W(m(bowl))); for (let i = 0; i < COL.n; i++) put(s * (COL.x0 + i * COL.step), 0, 0.66); }
  for (const [x, z] of POSTS) put(x, z, 0.13); for (const [x, z] of POLES) put(x, z, 0.9); for (const [x, z] of SEATS) { const a = Math.sign(x) * -0.42, c = Math.cos(a), s = Math.sin(a), q = [[-0.96, -0.31], [-0.96, 0.31], [0.98, 0.31], [0.98, -0.31]].flatMap(([u, v]) => [x + u! * c + v! * s, z - u! * s + v! * c]); solid.push(W(q)); } for (const [x, z] of TROUGHS) solid.push(W(ringRect(x - 1, z - 0.5, x + 1, z + 0.5)));
  // after dark (photo of the night on Wikimedia Commons): cool floodlights from the plaza and around the statue, amber lamps on the ledge under the vault
  const cool: V3 = [0.8, 0.9, 1], white: V3 = [0.95, 0.97, 1], amber: V3 = [1, 0.6, 0.2], lights: PropLight[] = [], lamp = (x: number, y: number, z: number, color: V3, intensity: number, range: number, to: V3, cone: number): void => { const d: V3 = [to[0] - x, to[1] - y, to[2] - z], l = Math.hypot(...d); lights.push({ pos: [x, y + UP, z], color, intensity, range, dir: [d[0] / l, d[1] / l, d[2] / l], cone }); };
  for (const q of [-1, 1]) for (const s of [-1, 1]) {
    lamp(s * 4.4, 18.8, q * 2.9, white, 60, 14, [0, 24, 0], 0.7); lamp(s * 3.28, 9.35, q * 1.7, amber, 34, 11, [-s * 0.5, 12.6, q * 0.6], 1.3); lamp(s * CX, 0.5, q * 9.4, cool, q < 0 ? 150 : 80, 24, [s * 5.4, 11, q * 4], 0.55); lamp(s * 1.6, 15.2, q * 6.2, cool, 24, 9, [s * 1.6, 16.6, q * 3.2], 1.2); }
  for (const s of [-1, 1]) { lamp(s * (CX - 0.9), Y.top + 0.5, -CZ - 2.4, white, 26, 8, [s * CX, Y.top + 2.3, -CZ], 0.7); lamp(s * (R + 0.8), 0.5, -HD - 2.6, amber, 95, 20, [s * (R + 0.5), 12, -HD - 0.1], 0.5); } // (the two figures at the corners; amber round the opening)
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) lamp(s * (12.5 + i * 8.4), 0.4, -4.2, cool, 46, 15, [s * (12.5 + i * 8.4), 7.5, 0], 0.95); for (const s of [-1, 1]) { const [x, z] = at(PY.a / 2, 5.2), [tx, tz] = at(PY.a / 2, PY.r0); lamp(s * x, 0.4, z, cool, 90, 20, [s * tx, 7.5, tz], 0.8); }
  return { geo, far, lights, solid, loose, statues: { file: '/assets/gates.bin', list } };
}
const world = worldRing(X, Z, YAW), V = world([5.5, -33]);
export const princesGates: LandmarkDef = {
  id: 'princes-gates', name: "Princes' Gates", blurb: 'Opened by Prince Edward and Prince George on 30 August 1927, sixty years after Confederation. Nine columns on either side stand for the nine provinces of that time. Victory holds a laurel wreath and a maple leaf; the statue is a copy of 1987, because the first one was crumbling.',
  x: X, z: Z, yaw: YAW, clear: [world(ringRect(-48, -8, 48, 5))], bare: [world(ringRect(-48, -24, 48, 6))], view: lookFrom(V[0]!, V[1]!, X, Z), build,
};
