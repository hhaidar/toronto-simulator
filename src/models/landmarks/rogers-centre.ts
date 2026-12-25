/**
 * Rogers Centre with the roof closed. Model origin = centre of the drum, axes along the grid (arches span east–west).
 *
 * Roof: a quarter dome at either end and two nested barrel arches; the south arch is the outermost. Profiles, rails,
 * drum radii and the wall grid follow the City's survey model; street level is taken at the Bremner Boulevard plaza.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { audience, nooks } from './audience.ts';
import { Face, D2R, beam, ccw, clean, doors, lerp, lookFrom, rect, reveal, sheet, shift, slab, text } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { Emit, GL, L, M } from './mats.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { BuildingRec } from '../../shared/city-types.ts';
import { hall as pane } from './halls.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -802.45, OZ = 387.2;

const CONC = defineMaterial('lm.rc.concrete', { color: [0.6, 0.59, 0.565], rough: 0.92, tex: 'concrete_wall' });
const CONC_LT = defineMaterial('lm.rc.concrete.light', { color: [0.64, 0.63, 0.605], rough: 0.9, tex: 'concrete_wall' });
const CONC_DK = defineMaterial('lm.rc.concrete.shade', { color: [0.45, 0.44, 0.41], rough: 0.95, tex: 'concrete_wall' });
const JOINT = defineMaterial('lm.rc.joint', { color: [0.36, 0.35, 0.33], rough: 0.95 });
const ROOF = defineMaterial('lm.rc.roof', { color: [0.865, 0.87, 0.865], rough: 0.46 });
const ROOF_B = defineMaterial('lm.rc.roof.b', { color: [0.84, 0.847, 0.845], rough: 0.5 });
const SEAM = defineMaterial('lm.rc.roof.seam', { color: [0.66, 0.67, 0.68], rough: 0.6 });
const FASCIA = defineMaterial('lm.rc.fascia', { color: [0.79, 0.8, 0.8], rough: 0.5, tex: 'metal_corrugated', emissive: [1, 1, 1], emit: 0.45, channel: Emit.Led });
const RIBBED = defineMaterial('lm.rc.ribbed', { color: [0.68, 0.675, 0.65], rough: 0.55, metal: 0.2, tex: 'metal_corrugated' });
const LOUVRE = defineMaterial('lm.rc.louvre', { color: [0.33, 0.335, 0.34], rough: 0.7 });
const BLUE = defineMaterial('lm.rc.glass', { color: [0.045, 0.1, 0.165], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.86, 0.66], emit: 0.5, channel: Emit.Interior });
const RED = defineMaterial('lm.rc.red', { color: [0.72, 0.06, 0.08], rough: 0.4, emissive: [1, 0.1, 0.09], emit: 3.4, channel: Emit.Night });
const VOID = defineMaterial('lm.rc.void', { color: [0.1, 0.1, 0.1], rough: 0.95, noSnow: true });
const SIGNBLUE = defineMaterial('lm.rc.signblue', { color: [0.06, 0.2, 0.46], rough: 0.4, emissive: [0.2, 0.45, 1], emit: 0.8, channel: Emit.Night });

/** Drop below the crest at distance x from the ridge. */
const drop = (a: number, b: number) => (x: number) => a * x * x + b * x ** 4;
const outer = drop(0.00345, 6.6e-8), under = drop(0.0044, 1.22e-7);
const ZS = 52.8, ZM = 0.8, ZN = -50.2; // south face, step between the arches, north face
const P = (phi: number, r: number): V2 => [Math.sin(phi * D2R) * r, Math.cos(phi * D2R) * r];
const arcFace = (a0: number, a1: number, r: number, y = 0) => { const a = P(a0, r), b = P(a1, r); return Face.from(a[0], a[1], b[0], b[1], y); };

/** One barrel panel: crest height, half span, z range; `s` = which end shows a full fascia. */
function barrel(g: Geo, hi: boolean, crest: number, half: number, z0: number, z1: number, lip: number, s: 1 | -1): void {
  const n = hi ? 44 : 14, k = half / 104, y = (x: number) => crest - outer(x / k), xs = Array.from({ length: n + 1 }, (_, i) => lerp(-half, half, i / n));
  const bev = 2.8, a = z0 + (s < 0 ? bev : 0.6), b = z1 - (s > 0 ? bev : 0.6), strips = hi ? 9 : 1;
  const row = (z: number, dy = 0): V3[] => xs.map((x) => { const sl = -(2 * 0.00345 * (x / k) + 4 * 6.6e-8 * (x / k) ** 3) / k, l = Math.hypot(1, sl); return [x - (sl / l) * dy * -1 * -1, y(x) + dy / l, z]; });
  for (let i = 0; i < strips; i++) { g.use(i % 2 ? ROOF_B : ROOF); g.loft([row(lerp(b, a, i / strips)), row(lerp(b, a, (i + 1) / strips))]); }
  if (hi) { g.use(SEAM); for (let i = 1; i < strips; i++) { const z = lerp(b, a, i / strips); g.loft([row(z + 0.07, 0.05), row(z - 0.07, 0.05)]); }
    // ridge catwalk
    g.use(SEAM); g.box(0, crest + 0.16, (a + b) / 2, 0.7, 0.22, b - a, 'y'); }
  // bevelled edges
  const e1 = row(s > 0 ? z1 : z0, -lip), e0 = row(s > 0 ? b : a), o1 = row(s > 0 ? z0 : z1, -0.5), o0 = row(s > 0 ? a : b);
  g.use(ROOF); if (s > 0) { g.loft([e1, e0]); g.loft([o0, o1]); } else { g.loft([e0, e1]); g.loft([o1, o0]); }
}

/** Ribbed end wall of an arch down to the dark weather seal, plus the flat bottoms at the springings. */
function fascia(g: Geo, hi: boolean, crest: number, half: number, z: number, s: 1 | -1, lip: number, lowCrest: number, foot: number): void {
  const k = half / 104, slope = (x: number) => Math.hypot(1, (2 * 0.00345 * (x / k) + 4 * 6.6e-8 * (x / k) ** 3) / k);
  let inner = 60, hx = 80; while (lowCrest - under(inner) > foot) inner += 0.05; while (crest - outer(hx / k) - lip / slope(hx) > foot + 0.02) hx += 0.05;
  const n = hi ? 40 : 12, T = (t: number): V3 => { const x = hx * t, sl = -(2 * 0.00345 * (x / k) + 4 * 6.6e-8 * (x / k) ** 3) / k, l = Math.hypot(1, sl); return [x + (sl / l) * lip, Math.max(foot + 0.02, crest - outer(x / k) - lip / l), z]; }, B = (t: number, d = 0): V3 => { const x = inner * t; return [x * (1 + d / 76), Math.max(foot, lowCrest - under(x) + d), z]; };
  const q = (a: V3, b: V3, c: V3, d: V3, uv?: [V2, V2, V2, V2]) => { if (s > 0) g.quad(a, b, c, d, uv); else g.quad(b, a, d, c, uv && [uv[1], uv[0], uv[3], uv[2]]); };
  let u = 0;
  for (let i = 0; i < n; i++) {
    const a = lerp(-1, 1, i / n), b = lerp(-1, 1, (i + 1) / n), A = B(a, 0.7), C = B(b, 0.7), E = T(b), F = T(a), w = Math.hypot(E[0] - F[0], E[1] - F[1]), h0 = Math.hypot(A[0] - F[0], A[1] - F[1]), h1 = Math.hypot(C[0] - E[0], C[1] - E[1]);
    g.use(FASCIA); q(A, C, E, F, [[u, 0], [u + w, 0], [u + w, h1], [u, h0]]); u += w;
    g.use(LOUVRE); q(B(a), B(b), C, A); // seal
    const back = -s * 3.4, A2: V3 = [B(a)[0], B(a)[1], z + back], C2: V3 = [B(b)[0], B(b)[1], z + back]; q(C2, B(b), B(a), A2);
    if (hi && i && i % 2 === 0) { g.use(SEAM); const p = B(a, 0.7), t = T(a), e = 0.07, o = s * 0.03; q([p[0] - e, p[1], z + o], [p[0] + e, p[1], z + o], [t[0] + e, t[1], z + o], [t[0] - e, t[1], z + o]); }
  }
}

/** Quarter dome: ribs fan from the crest of the cut plane down to the ring at r = 97.3. */
function quarterDome(g: Geo, hi: boolean, zc: number, s: 1 | -1): void {
  const yb = 35.4, yt = 74.4, R = 97.3, nA = hi ? 28 : 12, nR = hi ? 8 : 4, half = Math.asin(82.4 / R);
  const pt = (i: number, t: number, lift = 0, e = 0): V3 => {
    // base points spread evenly along the ring; ribs are straight in plan
    const ph = lerp(-half, half, i / nA) + (e / R), bx = Math.sin(ph) * R, bz = s * Math.sqrt(Math.max(0, R * R - bx * bx)), az = zc, w = Math.pow(Math.abs(i / nA - 0.5) * 2, 2.2);
    const gd = 0.74 * t + 0.26 * t ** 5, ga = 0.84 * t * t + 0.16 * t ** 4; const x = bx * t, z = lerp(az, bz, t);
    return [x, yt - (yt - yb) * lerp(gd, ga, w) + lift, z];
  };
  const ts = Array.from({ length: nR + 1 }, (_, i) => Math.pow(i / nR, 0.9));
  const rows = (ta: number[]) => ta.map((t) => Array.from({ length: nA + 1 }, (_, i) => pt(i, Math.max(t, 0.012))));
  const put = (r: V3[][]) => { if (s > 0) g.loft(r.slice().reverse()); else g.loft(r); };
  g.use(ROOF); put(rows(ts));
  // white collar following the cut plane up to the weather seal of the arch
  for (const e of [0, nA]) for (let k = 0; k < nR; k++) {
    const q = (t: number): [V3, V3] => { const a = pt(e, t), x = a[0], top = Math.max(35.4, 76.5 - under(Math.min(82.4, Math.abs(x)))); return [a, [x, Math.max(a[1] + 0.05, top), a[2]]]; };
    const [a, A] = q(Math.max(0.012, ts[k]!)), [b, B] = q(ts[k + 1]!), L = e ? s : -s; g.use(ROOF); if (L > 0) g.quad(a, b, B, A); else g.quad(b, a, A, B);
    if (hi) { g.use(SEAM); const m = (p: V3, o: number): V3 => [p[0], p[1] + o, p[2] + s * 0.02]; if (L > 0) g.quad(m(a, 0.06), m(b, 0.06), m(b, 0.22), m(a, 0.22)); else g.quad(m(b, 0.06), m(a, 0.06), m(a, 0.22), m(b, 0.22)); }
  }
  g.use(ROOF); g.box(0, yt + 0.02, zc + s * 0.35, 2.6, 0.36, 1.1, 'y');
  if (hi) { g.use(SEAM); for (let i = 1; i < nA; i++) for (let k = 1; k < nR; k++) { const a = pt(i, ts[k]!, 0.05, -0.07), b = pt(i, ts[k]!, 0.05, 0.07), c = pt(i, ts[k + 1]!, 0.05, 0.07), d = pt(i, ts[k + 1]!, 0.05, -0.07); if (s > 0) g.quad(d, c, b, a); else g.quad(c, d, a, b); } }
}

function roof(g: Geo, hi: boolean): void {
  barrel(g, hi, 88, 104, ZM, ZS, 2.5, 1); fascia(g, hi, 88, 104, ZS, 1, 2.5, 76.2, 42.6);
  barrel(g, hi, 83.3, 99.6, ZN, ZM + 3, 2.2, -1); fascia(g, hi, 83.3, 99.6, ZN, -1, 2.2, 76.2, 40.6);
  // step between the arches: narrow vertical skirt under the outer one
  const n = hi ? 40 : 12; g.use(FASCIA); for (let i = 0; i < n; i++) { const a = lerp(-104, 104, i / n), b = lerp(-104, 104, (i + 1) / n), y = (x: number) => 88 - outer(x) - 0.5, lo = (x: number) => Math.max(41, 83.3 - outer(x / 0.9577) - 0.3); g.quad([b, Math.min(lo(b), y(b) - 0.05), ZM], [a, Math.min(lo(a), y(a) - 0.05), ZM], [a, y(a), ZM], [b, y(b), ZM]); }
  quarterDome(g, hi, ZS - 2.6, 1); quarterDome(g, hi, ZN + 2.6, -1);
  // panels closing the gap under each arch foot, and the bogie skirts above the rails
  for (const s of [1, -1]) for (const [z, y1, f] of [[ZS - 1.2, 42.7, 1], [ZN + 1.2, 40.7, -1]] as const) { g.use(RIBBED); const xo = f > 0 ? 104.6 : 101, a: V3 = [s > 0 ? 79.4 : -xo, 34.6, z], b: V3 = [s > 0 ? xo : -79.4, 34.6, z], c: V3 = [b[0], y1, z], d: V3 = [a[0], y1, z]; if (f > 0) g.quad(a, b, c, d); else g.quad(b, a, d, c); }
  for (const s of [1, -1]) { g.use(LOUVRE); g.box(s * 103.2, 42.6, (ZS + ZM) / 2, 1.8, 1.4, ZS - ZM - 1, 'y'); g.box(s * 99.2, 40.4, (ZM + ZN) / 2, 1.8, 1.6, ZM - ZN - 1, 'y'); }
}

function drum(g: Geo, hi: boolean): void {
  const segs = hi ? 84 : 40, H = (p: V2[]) => g.lathe(0, 0, p, segs);
  // ledge behind the parapet with the ring rail, parapet band, clerestory
  g.use(M.concrete); H([[105.3, 34.7], [96, 34.7]]);
  g.use(CONC); H([[105.7, 30.4], [106.05, 30.6], [106.05, 30.6], [106.05, 36.1], [106.05, 36.1], [105.3, 36.1], [105.3, 36.1], [105.3, 34.7]]);
  g.use(RIBBED); H([[105.25, 24.5], [105.25, 30.4]]); g.use(CONC); H([[105.25, 30.4], [105.7, 30.4]]); H([[105.3, 23.5], [106.0, 23.6], [106.0, 23.6], [106.0, 24.35], [106.0, 24.35], [105.25, 24.5]]);
  if (hi) {
    g.use(LOUVRE); H([[97.4, 34.75], [97.4, 35.5]]);
    g.use(JOINT); for (const y of [32.4, 34.3]) H([[106.062, y], [106.062, y + 0.05]]);
    for (let i = 0; i < 50; i++) { const phi = i * 7.2 + 3.6; if (Math.abs(((phi + 180) % 360) - 180) > 62) continue; const f = arcFace(phi - 0.2, phi + 0.2, 105.9, 0); g.use(CONC); slab(g, f, 0, 24.4, f.len, 30.6, -0.7, 0.05, 'tb'); g.use(JOINT); slab(g, f, f.len / 2 - 0.03, 30.6, f.len / 2 + 0.03, 36.1, 0, 0.17, 'tblr');
      if (i % 3 !== 1) { const q = arcFace(phi + 2, phi + 5.2, 105.25, 0); g.use(LOUVRE); slab(g, q, 0, 26.2, q.len, 29.2, 0, 0.12); } }
  }
  // ---- south side below the clerestory
  const Y = 23.55, bay = (a0: number, a1: number, r: number, open: V2[][], mat = CONC) => { const f = arcFace(a0, a1, r); g.use(mat); sheet(g, f, rect(0, 0, f.len, Y), open); return f; };
  const glassBay = (a0: number, a1: number, gate: number) => {
    const f = arcFace(a0, a1, 105.3), w = f.len, win = rect(0.75, 6.9, w - 0.75, 22.3), dr = rect(1.6, 0.15, w - 1.6, 4.2);
    g.use(CONC); sheet(g, f, rect(0, 0, w, Y), gate ? [win, dr] : [win]); reveal(g, f, win, 0, -0.9); g.use(BLUE); sheet(g, f, win, [], -0.9);
    g.use(CONC_LT); slab(g, f, 0.3, 6.35, w - 0.3, 6.9, 0, 0.35);
    if (gate) { g.use(CONC_DK); reveal(g, f, dr, 0, -1.6); if (hi) doors(g, f.sub(1.6, w - 1.6, 0.15, -1.6), 0, w - 3.2, 4.0, 7, { frame: L.alu, glass: gate, pull: M.steel, transom: 1.1, lite: true }); else { g.use(gate); sheet(g, f, dr, [], -1.6); } canopy(g, hi, f, 0.6, w - 0.6, 4.7, 3.4); }
    if (hi) { g.use(L.alu); for (let i = 1; i < 7; i++) { const u = lerp(0.75, w - 0.75, i / 7); slab(g, f, u - 0.04, 6.9, u + 0.04, 22.3, -0.9, -0.8, 'tb'); } for (let i = 1; i < 7; i++) { const v = lerp(6.9, 22.3, i / 7); slab(g, f, 0.75, v - 0.045, w - 0.75, v + 0.045, -0.9, -0.77, 'lr'); } g.use(JOINT); for (const v of [2.2, 4.4]) if (!gate) slab(g, f, 0, v, w, v + 0.05, 0, 0.012, 'lrtb'); }
    return f;
  };
  const edges = [[-47.4, -40.2, -33.2, -26.2], [-10.7, -3.55, 3.55, 10.7], [26.2, 33.2, 40.2, 47.4]];
  edges.forEach((e, gi) => { for (let i = 0; i < 3; i++) glassBay(e[i]!, e[i + 1]!, i === 1 ? pane((['gateSouthWest', 'gateSouth', 'gateSouthEast'] as const)[gi]!) : 0); for (let i = 0; i < 4; i++) { const f = arcFace(e[i]! - 0.42, e[i]! + 0.42, 105.35); g.use(CONC_LT); slab(g, f, 0, 0, f.len, Y, -0.6, 0.55, 'tb'); } });
  // blocks with ribbon windows
  for (const s of [-1, 1]) {
    const a0 = s < 0 ? -26.2 : 10.7, a1 = s < 0 ? -10.7 : 26.2, n = hi ? 4 : 2, R = 108.5; const strips = [8.4, 12.0, 15.6, 19.2];
    for (let i = 0; i < n; i++) {
      const p0 = lerp(a0, a1, i / n), p1 = lerp(a0, a1, (i + 1) / n), w = arcFace(p0, p1, R).len, has = hi && (s < 0 ? i < 2 : i > 1), holes = has ? strips.map((v) => rect(i % 2 ? 0 : 0.9, v, i % 2 ? w - 1.4 : w, v + 0.95)) : [];
      const clampH = holes.map((h) => h.map((p) => [Math.min(w - 0.02, Math.max(0.02, p[0])), p[1]] as V2)); const f = bay(p0, p1, R, clampH);
      for (const h of clampH) { g.use(CONC_DK); reveal(g, f, h, 0, -0.35); g.use(BLUE); sheet(g, f, h, [], -0.35); }
      if (hi) { g.use(JOINT); for (const v of [3.6, 7.2, 10.9, 14.5, 18.1, 21.7]) slab(g, f, 0, v, w, v + 0.05, 0, 0.012, 'lrtb'); }
    }
    for (const [p, d] of [[a0, 0], [a1, 1]] as const) { const o = P(p, R), i = P(p, 104.8), f = d ? Face.from(o[0], o[1], i[0], i[1]) : Face.from(i[0], i[1], o[0], o[1]); g.use(CONC); sheet(g, f, rect(0, 0, f.len, Y)); }
    g.use(M.concrete); const ring: number[] = []; for (let i = 0; i <= n; i++) ring.push(...P(lerp(a0, a1, i / n), R)); for (let i = n; i >= 0; i--) ring.push(...P(lerp(a0, a1, i / n), 105)); g.cap(ccw(ring), Y);
    // stair towers where the drum meets the side walls
    const T = ccw([s * 97.5, 60.3, s * 84, 76.8, s * 77.4, 71.4, s * 86.6, 60.3]);
    g.use(CONC_LT); g.extrude(T, 0, Y, { topMat: M.concrete });
    const f = s < 0 ? Face.from(-97.5, 60.3, -84, 76.8) : Face.from(84, 76.8, 97.5, 60.3), u0 = s < 0 ? f.len * 0.52 : f.len * 0.12, u1 = s < 0 ? f.len * 0.88 : f.len * 0.48;
    if (hi) { for (let i = 0; i < 5; i++) { const v = 7 + i * 3.05; g.use(CONC_DK); slab(g, f, u0 - 0.2, v - 0.2, u1 + 0.2, v + 1.35, 0, 0.1); g.use(BLUE); slab(g, f, u0, v, u1, v + 1.15, 0.1, 0.11, 'lrtb'); g.use(CONC_LT); slab(g, f, (u0 + u1) / 2 - 0.12, v, (u0 + u1) / 2 + 0.12, v + 1.15, 0.1, 0.16, 'tb'); } g.use(JOINT); for (let i = 1; i < 7; i++) slab(g, f, 0, i * 3.35, f.len, i * 3.35 + 0.05, 0, 0.012, 'lrtb'); doors(g, f.sub(0, f.len, 0.13, 0.01), f.len / 2 - 1, f.len / 2 + 1, 2.3, 2, { frame: L.frameDark, glass: GL.dim, pull: M.steel }); }
  }
  // name on the parapet, letter by letter round the curve
  const NAME = 'ROGERS CENTRE', h = 2.75;
  for (const mid of [-41, 38]) {
    const sx = 0.85, total = lettersWidth('black', NAME, h, 0, sx); let x = -total / 2;
    for (let i = 0; i < NAME.length; i++) { const c = NAME[i]!, u = lettersWidth('black', NAME.slice(0, i), h, 0, sx), w = lettersWidth('black', NAME.slice(0, i + 1), h, 0, sx) - u; if (c === ' ') continue; x = -total / 2 + u; const phi = mid + ((x + w / 2) / 106.05) / D2R, f = arcFace(phi - 0.6, phi + 0.6, 106.12); if (hi) letters(g, f, 'black', c, f.len / 2 - w / 2, 31.9, h, { sx, depth: 0.34, d: 0.1, face: RED, side: RED }); else { g.use(RED); slab(g, f, f.len / 2 - w * 0.4, 32, f.len / 2 + w * 0.4, 34.4, 0.1, 0.4, 'lrtb'); } }
  }
}

/** Glazed entrance canopy with a white steel edge truss, hung on a wall between u0 and u1. */
function canopy(g: Geo, hi: boolean, f: Face, u0: number, u1: number, y: number, out: number): void {
  g.use(GL.clear); g.quad(f.p(u0, y + 0.35, out), f.p(u1, y + 0.35, out), f.p(u1, y + 1.5, 0.05), f.p(u0, y + 1.5, 0.05)); g.quad(f.p(u1, y + 0.31, out), f.p(u0, y + 0.31, out), f.p(u0, y + 1.46, 0.05), f.p(u1, y + 1.46, 0.05));
  g.use(L.steelWhite); slab(g, f, u0, y + 0.25, u1, y + 0.4, out - 0.12, out + 0.04); slab(g, f, u0, y - 0.75, u1, y - 0.62, out - 0.1, out + 0.02);
  g.use(BLUE); g.quad(f.p(u0, y - 0.62, out - 0.03), f.p(u1, y - 0.62, out - 0.03), f.p(u1, y + 0.25, out - 0.03), f.p(u0, y + 0.25, out - 0.03)); g.quad(f.p(u1, y - 0.62, out - 0.05), f.p(u0, y - 0.62, out - 0.05), f.p(u0, y + 0.25, out - 0.05), f.p(u1, y + 0.25, out - 0.05));
  if (!hi) return;
  const n = Math.max(2, Math.round((u1 - u0) / 2.7)); g.use(L.steelWhite);
  for (let i = 0; i <= n; i++) {
    const u = lerp(u0 + 0.05, u1 - 0.05, i / n); slab(g, f, u - 0.05, y - 0.62, u + 0.05, y + 0.25, out - 0.06, out + 0.03, 'tb'); beam(g, f.p(u, y + 1.42, 0.05), f.p(u, y + 0.28, out - 0.05), 0.09, 0.14, [0, 1, 0], false); beam(g, f.p(u, y - 0.68, out - 0.06), f.p(u, y - 0.68, 0.02), 0.08, 0.1, [0, 1, 0], false); beam(g, f.p(u, y - 0.66, out * 0.45), f.p(u, y + 0.95, 0.03), 0.06, 0.06, [0, 1, 0], false);
  }
}

/** East and west rail walls: concrete frame on a 13.6 m module, glazing set back behind it. */
function sideWall(g: Geo, hi: boolean, s: 1 | -1): void {
  const X = 109.4, f = s < 0 ? Face.from(-X, -101, -X, 60.3) : Face.from(X, 60.3, X, -101), U = (z: number) => (s < 0 ? z + 101 : 60.3 - z), top = 44;
  const box = (z0: number, z1: number, y0: number, y1: number): V2[] => { const a = U(z0), b = U(z1); return rect(Math.min(a, b), y0, Math.max(a, b), y1); };
  const holes: { l: V2[]; d: number; m: number; mul: number }[] = [], add = (z0: number, z1: number, y0: number, y1: number, d: number, m: number, mul = 4) => holes.push({ l: box(z0 + 0.65, z1 - 0.65, y0, y1), d, m, mul });
  for (const [a, b] of [[-100.6, -89], [-89, -75.6], [-75.6, -62.2], [-62.2, -48.8]] as const) { add(a, b, 35, 38.3, 1.6, VOID, 0); add(a, b, 30.6, 33.6, 0.7, RIBBED, 0); add(a, b, 25.4, 29.3, 0.7, RIBBED, 0); add(a, b, 18.6, 23.5, 0.9, BLUE); add(a, b, 11.6, 16.9, 0.9, BLUE); }
  for (const [a, b] of [[-34.3, -21], [-21, -7.4], [-7.4, 6.4], [6.4, 20], [20, 33.6], [33.6, 46]] as const) {
    const last = a > 30; if (a !== 6.4 && a !== 20) add(a, b, 35, 38.3, 1.6, VOID, 0); add(a, b, 30.6, 33.6, 0.7, RIBBED, 0); add(a, b, 25.4, 29.3, 0.7, RIBBED, 0);
    if (a !== -7.4) { add(a, b, 16.4, 23.1, 2.4, last ? CONC_LT : BLUE, last ? 0 : 8); add(a, b, 7.6, 14.5, 2.4, last ? CONC_LT : BLUE, last ? 0 : 8); }
    if (a !== -7.4 && a < 30) add(a, b, 0.15, 4.9, 3.2, pane(s < 0 ? 'gateWest' : 'gateEast'), -1);
  }
  g.use(CONC); sheet(g, f, rect(0, 0, f.len, top), hi ? holes.map((h) => h.l) : holes.filter((h) => h.d > 2).map((h) => h.l));
  for (const h of holes) {
    if (!hi && h.d < 2) { g.use(h.m); const [a, , c] = h.l as [V2, V2, V2]; slab(g, f, a[0], a[1], c[0], c[1], 0, 0.12, 'lrtb'); continue; }
    g.use(h.d > 2 ? CONC_LT : CONC); reveal(g, f, h.l, 0, -h.d); const [a, , c] = h.l as [V2, V2, V2];
    if (h.mul < 0) { if (hi) doors(g, f.sub(a[0], c[0], a[1], -h.d), 0, c[0] - a[0], c[1] - a[1], 8, { frame: L.alu, glass: h.m, pull: M.steel, transom: 1.9, lite: true }); else { g.use(h.m); sheet(g, f, h.l, [], -h.d); } continue; }
    g.use(h.m); sheet(g, f, h.l, [], -h.d);
    if (hi && h.mul) { const deep = h.d > 2, rows = deep ? 5 : 2; g.use(deep ? L.alu : L.frameDark); for (let i = 1; i <= h.mul; i++) { const u = lerp(a[0], c[0], i / (h.mul + 1)); slab(g, f, u - 0.045, a[1], u + 0.045, c[1], -h.d, -h.d + 0.1, 'tb'); } for (let k = 1; k < rows; k++) { const v = lerp(a[1], c[1], k / rows); slab(g, f, a[0], v - 0.04, c[0], v + 0.04, -h.d, -h.d + 0.08, 'lr'); } }
  }
  // dark louvres in the light ribbed panels, ribbon windows in the southern bay
  const mark = (z0: number, z1: number, y0: number, y1: number, d: number, m: number) => { const u0 = Math.min(U(z0), U(z1)), u1 = Math.max(U(z0), U(z1)); g.use(m); slab(g, f, u0, y0, u1, y1, -d, 0.06 - d, hi ? '' : 'lrtb'); };
  for (const [a, b, y0, y1] of [[19.2, 7.2, 30.9, 33.3], [32.8, 20.8, 30.9, 33.3], [39, 35.5, 26, 29], [44.6, 42.9, 26.3, 27.4], [31.4, 29.8, 26.3, 27.4], [17.4, 13.4, 25.9, 28.1], [4, -3.6, 25.9, 28.6], [-54, -58, 26, 28.4]] as const) mark(a, b, y0, y1, 0.69, LOUVRE);
  for (const [y0, y1] of [[17.7, 18.7], [20.4, 21.5], [8.9, 9.9], [11.9, 12.9]] as const) mark(42.5, 34.6, y0, y1, 2.39, BLUE);
  // two housings for air ducts hang on the coping
  for (const [z0, z1] of [[33, 20.7], [19.4, 7]] as const) { const a = U(z0), b = U(z1), u0 = Math.min(a, b), u1 = Math.max(a, b), t = 44.9, m = 39.2, k = 36.4, D = 2.1; g.use(L.panelWhite); slab(g, f, u0, 43.5, u1, t, -0.6, D + 0.04); g.use(RIBBED); g.quad(f.p(u0, m, D), f.p(u1, m, D), f.p(u1, 43.5, D), f.p(u0, 43.5, D)); g.use(CONC_LT); g.quad(f.p(u0, k), f.p(u1, k), f.p(u1, m, D), f.p(u0, m, D)); for (const e of [0, 1]) { const u = e ? u1 : u0, q: V3[] = [f.p(u, k), f.p(u, m, D), f.p(u, 43.5, D), f.p(u, 43.5)]; g.use(L.panelWhite); if (e) g.quad(q[1]!, q[0]!, q[3]!, q[2]!); else g.quad(q[0]!, q[1]!, q[2]!, q[3]!); } }
  // the name on the parapet over the three northern bays
  { const h = 3.3, sx = 0.85, a = U(6.4), b = U(-34.3), w = lettersWidth('black', 'ROGERS CENTRE', h, 0, sx), u = (a + b) / 2 - w / 2; if (hi) letters(g, f, 'black', 'ROGERS CENTRE', u, 39.4, h, { sx, depth: 0.4, d: 0.32, face: RED, side: RED }); else { g.use(RED); slab(g, f, u, 39.6, u + w * 0.46, 42.4, 0.3, 0.6, 'lrtb'); slab(g, f, u + w * 0.53, 39.6, u + w, 42.4, 0.3, 0.6, 'lrtb'); } }
  // girder of the crane rail along the coping
  if (hi) { g.use(M.steelDark); const a = Math.min(U(60), U(-4)), b = Math.max(U(60), U(-4)); for (const v of [44.25, 44.85]) slab(g, f, a, v, b, v + 0.16, -0.5, -0.3); for (let i = 0; i <= 20; i++) { const u = lerp(a, b - 0.14, i / 20); slab(g, f, u, 44, u + 0.14, 45, -0.46, -0.34, 'b'); } }
  // coping, back of the wall, roof strip with the crane rails
  g.use(CONC_LT); slab(g, f, 0, top - 1.1, f.len, top, 0, 0.3); g.use(CONC); slab(g, f, 0, 5.4, f.len, 6.6, 0, 0.18);
  const x0 = Math.min(s * X, s * 104.4), x1 = Math.max(s * X, s * 104.4), z0 = -101, z1 = 60.3; g.use(M.concrete); g.quad([x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]);
  const inner = (a: number, ya: number, b: number, yb: number, mat: number) => { g.use(mat); if (s < 0) g.quad([-a, ya, z0], [-a, ya, z1], [-b, yb, z1], [-b, yb, z0]); else g.quad([a, ya, z1], [a, ya, z0], [b, yb, z0], [b, yb, z1]); };
  // sloped inner flank, then the lower ledge carrying the second rail
  if (s < 0) { g.use(CONC_DK); g.quad([-104.4, top, z0], [-104.4, top, z1], [-101.5, 38.2, z1], [-101.5, 38.2, z0]); g.use(M.concrete); g.quad([-101.5, 38.2, z1], [-96.5, 38.2, z1], [-96.5, 38.2, z0], [-101.5, 38.2, z0]); g.use(CONC_DK); g.quad([-96.5, 34.7, z1], [-96.5, 34.7, z0], [-96.5, 38.2, z0], [-96.5, 38.2, z1]); }
  else { g.use(CONC_DK); g.quad([104.4, top, z1], [104.4, top, z0], [101.5, 38.2, z0], [101.5, 38.2, z1]); g.use(M.concrete); g.quad([96.5, 38.2, z1], [101.5, 38.2, z1], [101.5, 38.2, z0], [96.5, 38.2, z0]); g.use(CONC_DK); g.quad([96.5, 34.7, z0], [96.5, 34.7, z1], [96.5, 38.2, z1], [96.5, 38.2, z0]); }
  void inner; if (hi) { g.use(M.steelDark); for (const [x, y] of [[106.2, top], [99.2, 38.2]] as const) for (const e of [-0.75, 0.75]) g.box(s * x + e, y + 0.09, (z0 + z1) / 2, 0.12, 0.18, z1 - z0, 'y'); }
  // south end: stepped profile, two square recesses
  const S = s < 0 ? Face.from(-X, z1, -86, z1) : Face.from(86, z1, X, z1), V = (ax: number) => (s < 0 ? X - ax : ax - 86);
  const prof: V2[] = ([[X, 0], [86, 0], [86, 34.7], [96.5, 34.7], [96.5, 38.2], [101.5, 38.2], [104.4, top], [X, top]] as V2[]).map(([a, y]) => [V(a), y] as V2); if (s > 0) prof.reverse(); g.use(CONC); sheet(g, S, prof);
  if (hi) { g.use(JOINT); for (let i = 1; i < 10; i++) slab(g, S, V(s < 0 ? X : 98), i * 3.7, V(s < 0 ? 98 : X), i * 3.7 + 0.05, 0, 0.012, 'lrtb'); g.use(CONC_DK); for (const y of [28.6, 33.2]) { const u = V(s < 0 ? 107.6 : 104.6); slab(g, S, u, y, u + 3, y + 3, 0, 0.02, 'lrtb'); } }
  // gates
  for (const [a, b] of [[-34, -7.6], [6.6, 33.4]] as const) { const u0 = Math.min(U(a), U(b)), u1 = Math.max(U(a), U(b)); canopy(g, hi, f, u0, u1, 5.0, 4.6); if (hi) { const u = (u0 + u1) / 2; g.use(SIGNBLUE); slab(g, f, u - 1.5, 4.3, u + 1.5, 5.75, 4.66, 4.95); text(g, f, `GATE ${s > 0 ? (a < 0 ? 5 : 4) : a < 0 ? 9 : 8}`, u, 4.78, 0.48, { center: true, d: 4.96, face: L.letterWhite }); } }
}

/** Lower edge of the heavy head on both corner slabs; audience.ts hangs head, trays and people on the wall after giveWay has pressed it flat. */
const HEAD = 32.4;

function cornerSlab(g: Geo, hi: boolean, s: 1 | -1): void {
  const z = -102.4, IN = 79.6, OUT = 109.7, f = s < 0 ? Face.from(-IN, z, -OUT, z) : Face.from(OUT, z, IN, z), U = (ax: number) => (s < 0 ? ax - IN : OUT - ax);
  const loop = (p: V2[]): V2[] => { const q = p.map(([a, y]) => [U(a), y] as V2); return s < 0 ? q : q.reverse(); }, slope = (y: number) => lerp(IN, 101.4, Math.max(0, y - 8) / 36);
  const win = loop([[slope(9.4) + 1.6, 9.4], [106.4, 9.4], [106.4, 15.9], [slope(15.9) + 1.6, 15.9]]), ent = loop([[82.4, 0.15], [103.6, 0.15], [103.6, 3.7], [82.4, 3.7]]);
  const nook = nooks(s > 0, U(OUT), HEAD);
  g.use(CONC_LT); sheet(g, f, loop([[IN, 0], [OUT, 0], [OUT, 32.4], [slope(32.4), 32.4], [IN, 8]]), [win, ent, ...nook]);
  g.use(CONC_DK); reveal(g, f, win, 0, -0.6); reveal(g, f, ent, 0, -1.3); g.use(BLUE); sheet(g, f, win, [], -0.6);
  // return at the outer corner
  const e = (u: number, v: number, d: number) => f.p(u, v, d), o = s < 0 ? f.len : 0; g.use(CONC); if (s < 0) g.quad(e(o, 0, 0), e(o, 0, -2), e(o, 44, -2), e(o, 44, 0)); else g.quad(e(o, 0, -2), e(o, 0, 0), e(o, 44, 0), e(o, 44, -2));
  if (hi) {
    const wu = win.map((p) => p[0]), l = Math.min(...wu), h = Math.max(...wu); g.use(L.frameWhite); for (let i = 1; i < 10; i++) { const u = lerp(l, h, i / 10), ax = s < 0 ? u + IN : OUT - u, t = Math.min(15.9, 9.4 + Math.max(0, (ax - slope(9.4) - 1.6) * 1.65)); if (t > 9.8) slab(g, f, u - 0.06, 9.4, u + 0.06, t, -0.6, -0.42, 'tb'); }
    g.use(JOINT); for (const v of [7.9, 17.6, 19.4]) slab(g, f, Math.min(U(slope(v) + 0.2), U(OUT)), v, Math.max(U(slope(v) + 0.2), U(OUT)), v + 0.05, 0, 0.012, 'lrtb');
    const d0 = Math.min(U(82.4), U(103.6)), d1 = Math.max(U(82.4), U(103.6)); doors(g, f.sub(d0, d1, 0.15, -1.3), 0, d1 - d0, 3.55, 14, { frame: L.alu, glass: pane(s < 0 ? 'gateNorthWest' : 'gateNorthEast'), pull: M.steel, transom: 0.9, lite: true }); g.use(SIGNBLUE); slab(g, f, d0, 4.1, d1, 6.5, 0, 0.3); text(g, f, 'ROGERS CENTRE', (d0 + d1) / 2, 4.75, 1.1, { center: true, d: 0.31, depth: 0.08, face: L.letterWhite, side: L.panelGrey });
  } else { g.use(pane(s < 0 ? 'gateNorthWest' : 'gateNorthEast')); sheet(g, f, ent, [], -1.3); }
}

/** Beside the tracks the building is flatter than a circle: the drum behind the hotel and the corner blocks give way to them. */
function giveWay(g: Geo): void { const P = g.pos; for (let i = 0; i < P.length; i += 3) { const mid = Math.abs(P[i]!) < 60, from = mid ? -90.86 : -99.6; if (P[i + 2]! < from) P[i + 2] = from + (P[i + 2]! - from) * (mid ? 0.683 : 0.2); } }

/** The sloping inner edge of a corner slab, as deep as the recesses behind the golden spectators. */
function slopingEdge(g: Geo, f: Face, s: 1 | -1): void {
  const a = s < 0 ? 0 : f.len, b = s < 0 ? 21.8 : f.len - 21.8, e = (u: number, v: number, d: number) => f.p(u, v, d), D = -1.9; g.use(CONC_DK);
  if (s < 0) { g.quad(e(a, 0, D), e(a, 0, 0), e(a, 8, 0), e(a, 8, D)); g.quad(e(a, 8, D), e(a, 8, 0), e(b, 44, 0), e(b, 44, D)); } else { g.quad(e(a, 0, 0), e(a, 0, D), e(a, 8, D), e(a, 8, 0)); g.quad(e(a, 8, 0), e(a, 8, D), e(b, 44, D), e(b, 44, 0)); }
}

function build(hi: boolean): Geo {
  const g = new Geo(); roof(g, hi); drum(g, hi); for (const s of [-1, 1] as const) { sideWall(g, hi, s); cornerSlab(g, hi, s); }
  giveWay(g); for (const s of [-1, 1] as const) { const z = -100.16, f = s < 0 ? Face.from(-79.6, z, -109.7, z) : Face.from(109.7, z, 79.6, z); slopingEdge(g, f, s); audience(g, hi, f, s > 0, s < 0 ? 30.1 : 0, HEAD, { wall: CONC, light: CONC_LT, shade: CONC_DK, joint: JOINT }); }
  return clean(g);
}

/** Hotel wrapping the north side: a shallow glass crescent with two lift towers, two metres clear of the outermost track. Its ends stay behind the corner slabs and the recesses in them. */
function hotel(): BuildingRec[] {
  const base = { name: 'Marriott City Centre hotel wing', style: 0, wall: [168, 172, 174], glass: [84, 108, 128], trim: [196, 199, 200], floorH: 3.15, groundH: 5, bayW: 2.9, balcony: 0, roof: 0, use: 2 } as const, arc = (a0: number, a1: number, r: number, n: number, k = 1) => Array.from({ length: n + 1 }, (_, i) => { const q = P(lerp(a0, a1, i / n), r); return [q[0], -94.6 + (q[1] + 94.6) * k]; }).flat();
  const rec = (ring: number[], y1: number, seed: number, o: Partial<BuildingRec> = {}): BuildingRec => { const outer = ccw(shift(ring, OX, OZ)), n = outer.length / 2, fr: number[] = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, nz = outer[j * 2]! - outer[i * 2]!, L0 = Math.hypot(nz, outer[j * 2 + 1]! - outer[i * 2 + 1]!); if (nz / L0 < -0.55 && L0 > 5) fr.push(i); } return { ...base, wall: [...base.wall], glass: [...base.glass], trim: [...base.trim], outer, y0: 0, y1, tier: 0, seed, frontage: fr, ...o }; };
  const out = [rec([...arc(180 - 31, 180 + 31, 110.4, 12, 0.443), ...arc(180 + 31, 180 - 31, 97, 8, 0.443)], 34.4, 4101)];
  for (const s of [-1, 1]) {
    out.push(rec([s * 99.4, -98.2, s * 84.6, -98.2, s * 81.6, -90.4, s * 66.8, -100.8, s * 56.9, -94.6, ...[212, 220, 228, 236, 244].map((a) => P(a, 105.9)).flatMap((p) => [-s * p[0], p[1]]), s * 99.4, -44], 36.4, 4110 + s));
    out.push(rec([s * 59.4, -100.4, s * 35, -100.4, s * 35, -94, s * 53, -90], 49.4, 4120 + s, { style: 13, wall: [186, 188, 186], bayW: 4 }));
  }
  return out;
}

const FOOT = shift([-840.31, 286.8, -858, 286.8, -866, 290, -884, 296, -889.77, 286.9, -912.47, 286.9, -912.47, 448.4, -900.44, 448.4, -887, 464.6, -876.52, 469, -863.97, 478.66, -852.03, 485.6, -826.1, 494.67, -804.33, 494.2, -784.74, 494.74, -758.21, 486.16, -746.37, 479.44, -735.1, 470.81, -718, 465, -707.8, 448.4, -692.6, 448.4, -692.6, 286.9, -715.6, 286.9, -720.5, 296, -738, 290, -746, 286.8, -767, 286.8, -804, 285.4], 0, 0);
export const rogersCentre: LandmarkDef = {
  id: 'rogers-centre', name: 'Rogers Centre',
  blurb: 'Opened as SkyDome in 1989, the first stadium with a fully retractable motorised roof: four panels, 11,000 tonnes, twenty minutes to open.',
  x: OX, z: OZ, yaw: 0, clear: [[-914, 279, -914, 450, -890, 476, -850, 498, -804, 505, -758, 498, -718, 476, -693.5, 453, -693.5, 279]],
  view: lookFrom(-930, 560, OX, OZ),
  build() {
    const lights: PropLight[] = []; for (const s of [-1, 1]) for (const z of [-27, -14, 13, 27]) lights.push({ pos: [s * 111.6, 4.6, z], color: [1, 0.9, 0.75], intensity: 10, range: 14, dir: [0, -1, 0], cone: 1.15 }); for (const s of [-1, 1]) lights.push({ pos: [s * 93, 5, -106], color: [1, 0.9, 0.75], intensity: 10, range: 15, dir: [0, -1, 0], cone: 1.15 });
    return { geo: build(true), far: build(false), buildings: hotel(), lights, solid: [ccw(FOOT)] };
  },
};
