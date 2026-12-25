/**
 * Nathan Phillips Square: elevated walkway, pool edge with its three arches, TORONTO sign, stage, skate pavilion, ramp.
 * Model origin near the middle of the square. Water itself belongs to the street data; this adds the raised coping.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { Face, D2R, TAU, along, beam, boss, ccw, circle, clean, doors, evenPath, lerp, lookFrom, pathLength, pathOffset, rail, rect, ringOffset, ringRect, sheet, shift, slab, smoothPath, sweep, text, textWidth } from './kit.ts';
import { Emit, GL, L, M } from './mats.ts';
import { defineMaterial } from '../../core/materials.ts';
import { gated } from './square-landings.ts';
import { pane } from './panes.ts';
import type { LandmarkDef, PropLight } from './types.ts';
import { hang } from '../../shared/flags.ts';

const OX = -20, OZ = -640, S = (r: number[]) => shift(r, -OX, -OZ);
const CONC = defineMaterial('lm.np.concrete', { color: [0.635, 0.615, 0.58], rough: 0.88, tex: 'concrete' });
const CONC_B = defineMaterial('lm.np.concrete.pale', { color: [0.705, 0.69, 0.655], rough: 0.86, tex: 'concrete' });
const JOINT = defineMaterial('lm.np.joint', { color: [0.32, 0.31, 0.29], rough: 0.95 });
const CEDAR = defineMaterial('lm.np.cedar', { color: [0.42, 0.24, 0.13], rough: 0.7, tex: 'wood_planks' });
const BLACK = defineMaterial('lm.np.plinth', { color: [0.06, 0.06, 0.065], rough: 0.45 });
const PANELS = defineMaterial('lm.np.panels', { color: [0.4, 0.27, 0.17], rough: 0.5, tex: 'wood_planks' }), CARPET = defineMaterial('lm.np.carpet', { color: [0.16, 0.13, 0.12], rough: 0.95, noSnow: true });
const DOOR_GLASS = pane({ size: [1.02, 1.9], joint: [0.005, 0.005], metal: [0.2, 0.14, 0.09], tint: [0.9, 0.94, 0.92], mirror: 0.045, clear: 0.88, tilt: 0.003 });
const STRIP = defineMaterial('lm.np.strip', { color: [0.8, 0.78, 0.72], rough: 0.5, emissive: [1, 0.86, 0.66], emit: 3, channel: Emit.Night });
const LETTER = defineMaterial('lm.np.letter', { color: [0.9, 0.9, 0.9], rough: 0.35, coat: 0.4 });
/** One hue per letter; constant output, so it only takes over once the daylight goes. */
const hue = (n: string, c: [number, number, number]) => defineMaterial(`lm.np.sign.${n}`, { color: [0.25 + c[0] * 0.65, 0.25 + c[1] * 0.65, 0.25 + c[2] * 0.65], rough: 0.35, coat: 0.4, emissive: c, emit: 2.6, channel: Emit.Always, noSnow: true });
const SIGN = [hue('t1', [0.08, 0.35, 1]), hue('o1', [0.05, 0.75, 0.95]), hue('r', [0.05, 0.85, 0.35]), hue('o2', [0.75, 0.85, 0.05]), hue('n', [1, 0.55, 0.03]), hue('t2', [1, 0.16, 0.1]), hue('o3', [0.95, 0.08, 0.55])];
const LEAF = hue('leaf', [1, 0.06, 0.05]);
const WHEEL = ([['k', [0.05, 0.05, 0.05]], ['y', [0.95, 0.72, 0.05]], ['r', [0.8, 0.08, 0.06]], ['w', [0.93, 0.93, 0.92]]] as const).map(([n, c]) => defineMaterial(`lm.np.wheel.${n}`, { color: [...c], rough: 0.4, coat: 0.3, emissive: [...c], emit: 1.1, channel: Emit.Always, noSnow: true }));
const DECK = 4.1, W2 = 3.2;
/** Bridge over Queen Street to the hotel: its middle line, how it climbs over the streetcars, and where its columns stand (metres from the square). The road lies between 33.7 and 51.2. */
const OVER = [-80.26, -581.2, -80, -540, -79.8, -527.2], CLIMB = (t: number) => lerp(DECK, 6.45, Math.min(1, t / 32.5)), POSTS = [15.5, 31.6];

/** Straight or bent bridge deck with solid concrete parapets; y may vary along the path. */
function deck(g: Geo, hi: boolean, line: number[], y: (t: number) => number, half: number, o: { toGround?: number } = {}): void {
  const { path, skipL, skipR } = gated(line, half, OX, OZ); // the parapets open at the landings, corners and bridges
  const n = path.length / 2, lf = pathOffset(path, -half), rt = pathOffset(path, half), li = pathOffset(path, -half + 0.22), ri = pathOffset(path, half - 0.22); let d = 0; const D = [0];
  for (let i = 1; i < n; i++) { d += Math.hypot(path[i * 2]! - path[i * 2 - 2]!, path[i * 2 + 1]! - path[i * 2 - 1]!); D.push(d); }
  const P = (p: number[], i: number, v: number): V3 => [p[i * 2]!, v, p[i * 2 + 1]!], gap = (t: number, s?: [number, number][]) => !!s?.some(([a, b]) => t > a && t < b);
  for (let i = 0; i + 1 < n; i++) {
    const j = i + 1, a = y(D[i]!), b = y(D[j]!), m = (D[i]! + D[j]!) / 2, low = o.toGround !== undefined && Math.max(a, b) < o.toGround, ba = low ? 0.05 : a - 1.0, bb = low ? 0.05 : b - 1.0, uv = (h0: number, h1: number): [V2, V2, V2, V2] => [[D[i]!, 0], [D[j]!, 0], [D[j]!, h1], [D[i]!, h0]];
    g.use(M.concrete); g.quad(P(lf, i, a), P(rt, i, a), P(rt, j, b), P(lf, j, b)); // walked away from the viewer: left, right
    if (!low) { g.use(CONC); g.quad(P(rt, i, ba), P(lf, i, ba), P(lf, j, bb), P(rt, j, bb)); }
    g.use(CONC); const R = !gap(m, skipR), F = !gap(m, skipL), h = 1.1, ta = R ? a + h : a, tb = R ? b + h : b, la = F ? a + h : a, lb = F ? b + h : b;
    g.quad(P(rt, i, ba), P(rt, j, bb), P(rt, j, tb), P(rt, i, ta), uv(ta - ba, tb - bb)); g.quad(P(lf, j, bb), P(lf, i, ba), P(lf, i, la), P(lf, j, lb), uv(la - ba, lb - bb));
    if (R) { g.quad(P(ri, j, b), P(ri, i, a), P(ri, i, ta), P(ri, j, tb), uv(h, h)); g.quad(P(ri, i, ta), P(rt, i, ta), P(rt, j, tb), P(ri, j, tb)); }
    if (F) { g.quad(P(li, i, a), P(li, j, b), P(li, j, lb), P(li, i, la), uv(h, h)); g.quad(P(lf, i, la), P(li, i, la), P(li, j, lb), P(lf, j, lb)); }
  }
  if (hi) { g.use(JOINT); for (const [p, s] of [[rt, 1], [lf, -1]] as const) for (let t = 5.4; t < d; t += 5.4) { if (gap(t, s > 0 ? skipR : skipL)) continue; const q = along(p, Math.min(t, pathLength(p) - 0.1)), v = y(t), nx = -q.dz * s, nz = q.dx * s, e = 0.02; const A = (k: number, h: number): V3 => [q.x + q.dx * k * e * s + nx * 0.012, h, q.z + q.dz * k * e * s + nz * 0.012]; g.quad(A(-1, v - 1), A(1, v - 1), A(1, v + 1.1), A(-1, v + 1.1)); } }
}
const bent = (g: Geo, hi: boolean, x: number, z: number, dx: number, dz: number, top: number) => { g.use(CONC); for (const e of [-1.75, 1.75]) g.cylinder([x - dz * e, 0.1, z + dx * e], [x - dz * e, top, z + dx * e], 0.42, 0.42, hi ? 14 : 4, false); if (hi) beam(g, [x - dz * 2.5, top - 0.14, z + dx * 2.5], [x + dz * 2.5, top - 0.14, z - dx * 2.5], 0.8, 0.3); };

function walkway(g: Geo, hi: boolean): void {
  // west, south and east wings of the perimeter walk; the east one climbs to the podium terrace
  const west = S([-86.4, -699, -86.1, -645, -86.13, -587.6]), south = S([-89.3, -584.2, -20, -584.2, 46.3, -584.7]), east = S([43.06, -587.8, 43.08, -650, 43.09, -688, 43.09, -712]);
  const flat = () => DECK, eL = pathLength(east), ey = (t: number) => (t < eL - 25 ? DECK : lerp(DECK, 7.45, Math.min(1, (t - eL + 25) / 23)));
  deck(g, hi, evenPath(west, hi ? 14 : 60), flat, W2); deck(g, hi, south, flat, W2); deck(g, hi, evenPath(east, hi ? 6 : 30), ey, W2);
  g.use(M.concrete); const x0 = 39.9 - OX, x1 = 34.4 - OX; g.box((x0 + x1) / 2, 7.45 - 0.35, -712.3 - OZ, x0 - x1 + 0.4, 0.7, 5.4); // link into the podium
  for (const [p, skip] of [[west, 0], [south, 0], [east, 0]] as const) { const Lp = pathLength(p), n = Math.round(Lp / 10.7); void skip; for (let i = 0; i < n; i++) { const t = (Lp * (i + 0.5)) / n, q = along(p, t); bent(g, hi, q.x, q.z, q.dx, q.dz, (p === east ? ey(t) : DECK) - 0.95); } }
  // bridge over Queen Street to the hotel
  const br = S(OVER); deck(g, hi, evenPath(br, hi ? 9 : 27), CLIMB, 2.0); for (const t of POSTS) { const q = along(br, t); bent(g, hi, q.x, q.z, q.dx * 0.55, q.dz * 0.55, CLIMB(t) - 0.95); } arrival(g, hi);
  // stairs down to the square, hugging the inner side of the south wing
  for (const [xa, xb] of [[-60.4, -70.9], [17.4, 27.6]] as const) stair(g, hi, xa - OX, xb - OX, -588.9 - OZ);
  // City flags leaning out over the square
  if (hi) for (let i = 0; i < 9; i++) { const z = -676 + i * 9.6 - OZ, x = 39.7 - OX; g.use(L.frameWhite); g.tube([[x, 4.6, z], [x - 3.1, 7.3, z]], 0.045, 6); hang(g, { at: [x - 2.2, 6.52, z], h: 1.1, kind: 'toronto', up: [-0.754, 0.657, 0] }); }
}

/** Where the bridge arrives at the hotel: three glass doors to the mezzanine in a concrete frame, a small lit vestibule behind them, and plain concrete on either side in place of two of the windows. (The door came back when the hotel was renovated in 2022, after decades behind a glass wall; it is mostly locked.) */
const HOTEL = Face.from(-76.1 - OX, -527.6 - OZ, -83.5 - OX, -527.6 - OZ, 6.45), IN = 1.95, OUT = 5.45, HIGH = 2.2, FRONT = 2.3, LEAF_W = (OUT - IN) / 3;
function arrival(g: Geo, hi: boolean): void {
  const f = HOTEL, a = IN - 0.4, d = OUT + 0.4, H = HIGH, T = 2.48; g.use(CONC);
  for (const [u0, u1] of [[0, a], [d, 7.4]] as const) slab(g, f, u0, -1.1, u1, T, 0, 0.16); slab(g, f, a, H, d, T, 0, 0.16, 'lr'); // the wall around it
  for (const [u0, u1] of [[a, IN], [OUT, d]] as const) slab(g, f, u0, -1, u1, T, 0.16, FRONT + 0.25); slab(g, f, a - 0.12, H, d + 0.12, T, 0.16, FRONT + 0.8); // frame and canopy
  g.use(M.concrete); slab(g, f, IN, -0.3, OUT, 0, 0, 0.42, 'lrb'); if (!hi) { g.use(GL.warm); g.quad(f.p(IN, 0, FRONT), f.p(OUT, 0, FRONT), f.p(OUT, H, FRONT), f.p(IN, H, FRONT)); return; }
  g.use(CARPET); g.quad(f.p(IN, 0.012, FRONT), f.p(OUT, 0.012, FRONT), f.p(OUT, 0.012, 0.05), f.p(IN, 0.012, 0.05)); // inside: carpet, panelled wall with the inner doors, a lamp on either side
  g.use(PANELS); slab(g, f, IN, 0, OUT, H, 0.02, 0.17, 'lrtb'); for (const s of [IN, OUT - 0.02]) slab(g, f, s, 0, s + 0.02, H, 0.17, FRONT - 0.05, 'tb');
  g.use(L.bronze); for (const u of [2.95, 3.68, 4.41]) slab(g, f, u, 0, u + 0.05, 2.08, 0.17, 0.22, 'b'); slab(g, f, 2.95, 2.04, 4.46, 2.1, 0.17, 0.23, 'b'); g.use(GL.dim); g.quad(f.p(3, 0.1, 0.18), f.p(4.41, 0.1, 0.18), f.p(4.41, 2.04, 0.18), f.p(3, 2.04, 0.18));
  g.use(L.brass); for (const u of [3.62, 3.76]) slab(g, f, u, 0.85, u + 0.025, 1.35, 0.23, 0.26); g.use(STRIP); for (const u of [2.4, 4.86]) slab(g, f, u, 1.45, u + 0.14, 1.75, 0.17, 0.27); slab(g, f, 2.6, H - 0.03, 4.8, H - 0.005, 1.1, 1.2, 't');
  g.use(L.bronze); for (let k = 0; k < 3; k++) { const u0 = IN + k * LEAF_W + 0.012, u1 = u0 + LEAF_W - 0.024, D = FRONT; slab(g, f, u0, 0.01, u0 + 0.07, H, D - 0.02, D + 0.03); slab(g, f, u1 - 0.07, 0.01, u1, H, D - 0.02, D + 0.03); slab(g, f, u0 + 0.07, 0.01, u1 - 0.07, 0.24, D - 0.02, D + 0.03, 'lr'); slab(g, f, u0 + 0.07, H - 0.09, u1 - 0.07, H, D - 0.02, D + 0.03, 'lr'); }
  g.use(L.brass); for (let k = 0; k < 3; k++) { const u = k % 2 ? IN + k * LEAF_W + 0.05 : IN + (k + 1) * LEAF_W - 0.075; slab(g, f, u, 0.85, u + 0.025, 1.4, FRONT + 0.06, FRONT + 0.085); for (const v of [0.9, 1.32]) slab(g, f, u, v, u + 0.025, v + 0.03, FRONT + 0.03, FRONT + 0.06, 'lr'); }
  g.use(CARPET); slab(g, f, IN + 0.5, 0, OUT - 0.5, 0.014, FRONT + 0.25, FRONT + 1.35, 'b'); g.use(JOINT); for (const u of [0.02, 7.36]) slab(g, f, u, -1.1, u + 0.02, T, 0.16, 0.165, 'lrtb');
}
/** The clear glass of these doors. */
function arrivalPanes(): Geo { const g = new Geo(), f = HOTEL; g.use(DOOR_GLASS); for (let k = 0; k < 3; k++) { const u0 = IN + k * LEAF_W + 0.07, u1 = IN + (k + 1) * LEAF_W - 0.07; g.quad(f.p(u0, 0.2, FRONT), f.p(u1, 0.2, FRONT), f.p(u1, HIGH - 0.08, FRONT), f.p(u0, HIGH - 0.08, FRONT), [[k, 0], [k + 1, 0], [k + 1, 1], [k, 1]]); } return g; }

/** Straight flight parallel to the walkway: foot at xa → head at xb. */
function stair(g: Geo, hi: boolean, xa: number, xb: number, z: number): void {
  const n = hi ? 26 : 9, s = Math.sign(xb - xa), run = Math.abs(xb - xa) / n, H = DECK - 0.15, w = 1.25; g.use(M.concrete);
  for (let i = 0; i < n; i++) { const x = xa + s * i * run, y1 = 0.15 + (H * (i + 1)) / n, y0 = y1 - H / n, a: V3 = [x, y0, z - w], b: V3 = [x, y0, z + w]; const c: V3 = [x, y1, z + w], d: V3 = [x, y1, z - w]; if (s > 0) g.quad(a, b, c, d); else g.quad(b, a, d, c); const e: V3 = [x + s * run, y1, z - w], f: V3 = [x + s * run, y1, z + w]; if (s > 0) g.quad(d, c, f, e); else g.quad(c, d, e, f); }
  g.use(CONC); for (const e of [-1, 1]) { const zz = z + e * (w + 0.12), lo: V3 = [xa, 0.55, zz], hi2: V3 = [xb, DECK + 0.35, zz]; beam(g, lo, hi2, 0.24, 1.25, [0, 1, 0]); if (hi) { g.use(M.steel); g.tube([[xa, 1.42, zz], [xb, DECK + 1.2, zz]], 0.03, 5); for (let k = 0; k <= 5; k++) g.box(lerp(xa, xb, k / 5), lerp(1.28, DECK + 1.07, k / 5), zz, 0.04, 0.3, 0.04, 'yY'); g.use(CONC); } }
}

function ramp(g: Geo, hi: boolean): void {
  const c = smoothPath(S([29.9, -634.5, 30.07, -668.67, 29.58, -673.65, 28.06, -679.3, 26.66, -682.89, 25.1, -685.71, 23.32, -688.32, 21.01, -690.92, 16.85, -694.82, 12.61, -697.86, 8.3, -699.92, 4.14, -701.64, -0.4, -702.95]), hi ? 4 : 12), len = pathLength(c);
  deck(g, hi, c, (t) => lerp(0.16, 7.45, Math.pow(Math.min(1, t / (len - 1)), 0.96)), 3.1, { toGround: 3 });
  for (const t of [48, 58, 68, 78]) if (t < len) { const q = along(c, t); bent(g, hi, q.x, q.z, q.dx, q.dz, lerp(0.16, 7.45, Math.pow(t / (len - 1), 0.96)) - 0.95); }
}

function pool(g: Geo, hi: boolean): void {
  const r = S([-41.19, -629.95, -41.18, -599.9, 13.59, -599.81, 13.58, -629.87]), out = ringOffset(r, 0.75);
  g.use(CONC_B); sweep(g, out, true, [[0, 0.1], [0, 0.4], [-0.03, 0.44], [-0.75, 0.44]]); sweep(g, ccw(r).reduceRight<number[]>((o, _, i, a) => { if (i % 2 === 0) o.push(a[i]!, a[i + 1]!); return o; }, []), true, [[0, -0.6], [0, 0.44]]);
  // three arches springing from blocks either side of the water
  for (const [x, za, zb] of [[-9.6, -632.6, -596.9], [-0.83, -632.3, -597.9], [7.75, -631.9, -598]] as const) {
    const n = hi ? 80 : 18, zc = (za + zb) / 2 - OZ, h = (zb - za) / 2, X = x - OX, sec = (s: number) => { const a = s * Math.PI * 0.5, k = Math.pow(Math.abs(s), 2.2); return { z: zc + Math.sin(a) * h, y: Math.max(0, 10.9 * Math.pow(Math.max(0, Math.cos(a)), 0.92)), w: lerp(0.46, 0.92, k), t: lerp(0.34, 0.74, k) }; };
    const pts = Array.from({ length: n + 1 }, (_, i) => sec(lerp(-1, 1, i / n))), out = pts.map((_, i): V2 => { const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n, i + 1)]!, l = Math.hypot(b.z - a.z, b.y - a.y); return [(b.z - a.z) / l, -(b.y - a.y) / l]; }); // outwards, as y and z
    g.use(CONC_B); // back, flank, belly, flank: smooth along the curve, sharp at the four edges, concrete at its real size
    for (const [ax, at, bx, bt, nx, nt] of [[-1, 1, 1, 1, 0, 1], [1, 1, 1, -1, 1, 0], [1, -1, -1, -1, 0, -1], [-1, -1, -1, 1, -1, 0]] as const) {
      let u = 0, last = -1; pts.forEach((p, i) => {
        const [oy, oz] = out[i]!, e = nx ? p.t : p.w, at3 = (sx: number, st: number): V3 => [X + sx * p.w, p.y + oy * st * p.t, p.z + oz * st * p.t], N: V3 = [nx, oy * nt, oz * nt]; if (i) u += Math.hypot(p.z - pts[i - 1]!.z, p.y - pts[i - 1]!.y);
        const a = g.v(at3(ax, at), N, u, -e); g.v(at3(bx, bt), N, u, e); if (last >= 0) g.tri(last, a, a + 1).tri(last, a + 1, last + 1); last = a;
      });
    }
    // lamp recesses down both flanks
    if (hi) { g.use(M.lampWarm); for (let i = 1; i < 25; i++) { const p = sec(lerp(-1, 1, i / 26)); for (const e of [-1, 1]) { const cx = X + e * (p.w + 0.012), v = (a: number): V3 => [cx, p.y + Math.sin(a) * 0.11, p.z + Math.cos(a) * 0.11 * -e]; g.quad(v(0), v(Math.PI / 2), v(Math.PI), v(Math.PI * 1.5)); } } g.use(CONC_B); }
    for (const z of [za, zb]) g.box(X, 0.32, z - OZ, 2.3, 0.5, 1.9, 'y');
  }
}

/** Eleven-point leaf outline on a unit-high cell, stem down. */
const LEAF_PTS: V2[] = (() => { const h: V2[] = [[0.02, 0], [0.018, 0.2], [0.27, 0.16], [0.24, 0.24], [0.47, 0.43], [0.42, 0.46], [0.45, 0.6], [0.32, 0.575], [0.295, 0.635], [0.185, 0.52], [0.225, 0.8], [0.13, 0.755], [0, 1]]; return [...h.map(([x, y]) => [x, y] as V2), ...h.slice(0, -1).reverse().map(([x, y]) => [-x, y] as V2)]; })();

function sign(g: Geo, hi: boolean): void {
  // facing south over the water: plinth, circle, seven letters, leaf
  const f = Face.from(-39.9 - OX, -631.55 - OZ, -13.1 - OX, -631.55 - OZ, 0.1), w = f.len; g.use(BLACK); slab(g, f, 0, 0, w, 0.75, -2.0, 0.1); g.quad(f.p(w, 0, -2), f.p(0, 0, -2), f.p(0, 0.75, -2), f.p(w, 0.75, -2));
  const h = 3.0, v0 = 0.75, wt = 0.27, tr = 0.13, d0 = -1.35, dep = 0.85, B = f.back(); let u = 3.75, sx = 1; while (textWidth('TORONTO', h, wt, tr, sx) > w - 7.5) sx -= 0.01;
  'TORONTO'.split('').forEach((c, i) => {
    const cw = textWidth(c, h, wt, tr, sx); if (hi) { text(g, f, c, u, v0, h, { weight: wt, track: tr, depth: dep, d: d0, sx, face: LETTER, side: SIGN[i]! }); const q = new Geo(); q.use(LETTER); text(q, new Face([0, 0, 0], 1, 0, 1), c, 0, 0, h, { weight: wt, track: tr, d: 0, sx }); // rear faces: same outline seen from behind
      const m = f.m(u, v0, d0); const base = g.vertexCount; g.use(LETTER); for (let k = 0; k < q.vertexCount; k++) { const X = q.pos[k * 3]!, Y = q.pos[k * 3 + 1]!; g.v([m[0]! * X + m[12]!, m[13]! + Y, m[2]! * X + m[14]!], [-f.nx, 0, -f.nz], X, Y); } for (let k = 0; k < q.idx.length; k += 3) g.tri(base + q.idx[k]!, base + q.idx[k + 2]!, base + q.idx[k + 1]!);
      // glowing rim just inside the front face
      text(g, f, c, u + wt * 0.22 * h, v0 + wt * 0.22 * h, h * (1 - wt * 0.44), { weight: wt * 0.56, d: d0 + dep + 0.012, sx: sx * 1.0, face: SIGN[i]! }); }
    else { text(g, f, c, u, v0, h, { weight: wt, track: tr, d: d0 + dep, sx, face: SIGN[i]! }); }
    u += cw + tr * h;
  });
  const leaf = LEAF_PTS.map(([x, y]) => [w - 1.62 + x * 3.2, v0 + y * 3.15] as V2); g.use(LEAF); boss(g, f, leaf, d0, d0 + 0.7); const bl = LEAF_PTS.map(([x, y]) => [1.62 + x * 3.2, v0 + y * 3.15] as V2); sheet(g, B, bl, [], -d0);
  // four-colour circle
  const cu = 1.85, cv = v0 + 1.5, r = 1.5; for (let k = 0; k < 4; k++) { const a0 = 90 * k + 90, arc: V2[] = [[cu, cv]]; for (let i = 0; i <= 8; i++) { const a = (a0 + (90 * i) / 8) * D2R; arc.push([cu + Math.cos(a) * (r - 0.1), cv + Math.sin(a) * (r - 0.1)]); } g.use(WHEEL[[0, 2, 3, 1][k]!]!); sheet(g, f, arc, [], d0 + dep); sheet(g, B, arc.map(([x, y]) => [2 * cu - x + (w - 2 * cu), y] as V2).reverse(), [], -d0); }
  g.use(LETTER); boss(g, f, circle(cu, cv, r, hi ? 32 : 12), d0, d0 + dep + 0.03, [circle(cu, cv, r - 0.1, hi ? 32 : 12)]);
}

function pavilion(g: Geo, hi: boolean): void {
  const R = S([-75, -628.1, -75, -602.8, -56.8, -602.7, -56.65, -627.95]); g.use(CONC); g.extrude(R, 0.1, 3.0, { top: false });
  const over = ringOffset(R, 0.9); g.use(CONC_B); g.extrude(over, 3.0, DECK, { bottom: true, topMat: M.wood });
  const f = Face.ring(R), e = f[2]!; // east side, towards the pool
  const n = f.find((q) => q.nx > 0.9) ?? e, s = f.find((q) => q.nz > 0.9) ?? e; g.use(CEDAR); slab(g, n, 14.2, 0.1, 20.6, 3, 0, 0.12, 'b'); g.use(GL.lobby); slab(g, n, 1, 0.5, 6.4, 2.75, 0, 0.05); slab(g, s, 2, 0.5, 9, 2.75, 0, 0.05); g.use(L.frameDark); slab(g, n, 7.2, 0.1, 13.4, 2.9, 0, 0.03);
  if (hi) {
    g.use(L.alu); for (let i = 0; i <= 4; i++) slab(g, n, 1 + i * 1.33, 0.5, 1.08 + i * 1.33, 2.75, 0.05, 0.12, 'tb'); for (let i = 0; i <= 5; i++) slab(g, s, 2 + i * 1.38, 0.5, 2.08 + i * 1.38, 2.75, 0.05, 0.12, 'tb'); doors(g, n.sub(8, 12.6, 0.12, 0.04), 0, 4.6, 2.5, 4, { frame: L.alu, glass: GL.lobby, pull: M.steel, lite: true });
    const o = Face.ring(over), on = o.find((q) => q.nx > 0.9)!, os = o.find((q) => q.nz > 0.9)!; text(g, on, 'SKATES', 16.6, 3.2, 0.66, { d: 0.01, depth: 0.08, face: L.letterWhite, side: L.panelGrey }); text(g, on, 'SNACKS', 1.2, 3.2, 0.66, { d: 0.01, depth: 0.08, face: L.letterWhite, side: L.panelGrey }); text(g, os, 'SKATES', 3, 3.2, 0.66, { d: 0.01, depth: 0.08, face: L.letterWhite, side: L.panelGrey });
    const p = ringOffset(over, -0.12), at = (i: number, z = p[i * 2 + 1]!): V3 => [p[i * 2]!, DECK, z]; rail(g, [at(1, -611.02 - OZ), at(1), at(2), at(3), at(0), at(0, -616.18 - OZ)], 1.1, { every: 2.4, bars: 0, glass: GL.rail, metal: M.steel });
  }
  // glass box on the deck, white frame
  const b = S([-72.5, -613.1, -72.5, -607.9, -60.5, -607.9, -60.5, -613.1]); g.use(GL.lobby); g.extrude(b, DECK, 7.6, { top: false }); g.use(L.steelWhite); g.extrude(ringOffset(b, 0.5), 7.6, 8.1, { bottom: true });
  if (hi) for (const q of Face.ring(b)) { const k = Math.round(q.len / 2.4); for (let i = 0; i <= k; i++) { const u = Math.min(q.len - 0.12, Math.max(0, (q.len * i) / k - 0.06)); g.use(L.steelWhite); slab(g, q, u, DECK, u + 0.12, 7.6, 0, 0.1, 'tb'); } }
  g.use(CONC); const br = S([-82.9, -616.4, -82.9, -610.8, -75.8, -610.8, -75.8, -616.4]); g.extrude(br, DECK - 0.6, DECK, { bottom: true, topMat: M.concrete }); // bridge to the west walk
}

function stage(g: Geo, hi: boolean): void {
  const R = S([-75, -679.1, -75, -661.5, -53.5, -661.5, -53.5, -679.1]); g.use(CONC); g.extrude(R, 0.1, 1.4, { topMat: CEDAR });
  const steps = Face.from(-75 - OX, -661.5 - OZ, -53.5 - OX, -661.5 - OZ, 0.1); g.use(CONC_B); for (let i = 0; i < 4; i++) slab(g, steps, 1.5, 0, steps.len - 1.5, 0.98 - i * 0.325 + 0.0, 0, 0.36 * (i + 1), 'b');
  // steel and glass roof on two big white V frames
  const y = 9.7, r = S([-83.4, -680.4, -83.4, -660, -52.6, -660, -52.6, -680.4]), x0 = r[0]!, x1 = r[4]!, z0 = r[1]!, z1 = r[3]!; g.use(GL.rail); g.cap(r, y + 0.62); g.cap(r, y + 0.58, false); g.use(L.panelGrey); sweep(g, r, true, [[0, y], [0.1, y], [0.1, y + 0.7], [-0.15, y + 0.7]]);
  const nx = hi ? 9 : 3, nz = hi ? 6 : 2; g.use(L.steelWhite); for (let i = 0; i <= nx; i++) { const x = lerp(x0 + 0.1, x1 - 0.1, i / nx); g.box(x, y + 0.3, (z0 + z1) / 2, 0.14, 0.5, z1 - z0); } for (let i = 0; i <= nz; i++) g.box((x0 + x1) / 2, y + 0.16, lerp(z0 + 0.1, z1 - 0.1, i / nz), x1 - x0, 0.3, 0.12);
  for (const z of [z1 - 1.6, z0 + 1.6]) for (const [xb, a, b] of [[x0 + 9.5, x0 + 2, x0 + 17], [x1 - 6.5, x1 - 12.6, x1 - 0.8]] as const) { g.use(L.steelWhite); for (const t of [a, b]) beam(g, [xb, 0.2, z], [t, y, z], 0.62, 0.8, [0, 0, 1]); g.use(CONC); g.box(xb, 0.4, z, 2.4, 0.8, 1.6, 'y'); }
}

function build(hi: boolean): Geo { const g = new Geo(); walkway(g, hi); ramp(g, hi); pool(g, hi); sign(g, hi); pavilion(g, hi); stage(g, hi); return clean(g); }

const pillars = (p: number[], n: number, half = 0.45): number[][] => { const L0 = pathLength(p), o: number[][] = []; for (let i = 0; i < n; i++) { const q = along(p, (L0 * (i + 0.5)) / n); for (const e of [-1.75, 1.75]) { const x = q.x - q.dz * e, z = q.z + q.dx * e; o.push(ringRect(x - half, z - half, x + half, z + half)); } } return o; };
export const nathanPhillipsSquare: LandmarkDef = {
  id: 'nathan-phillips-square', name: 'Nathan Phillips Square',
  blurb: 'The city’s living room: a pool that freezes into a rink, three slender arches and the seven letters everyone photographs.',
  x: OX, z: OZ, yaw: 0, clear: [[-84, -681, -84, -660, -52, -660, -52, -681], [-76, -629, -76, -602, -55.8, -602, -55.8, -629], [-86, -562, -86, -524, -77, -524, -77, -562], /* the walkway, which the city's model has as one slab */ [-44, -644, -44, -640, -41, -640, -41, -644]],
  view: lookFrom(-22, -590.5, -25, -660),
  build() {
    const lights: PropLight[] = [], c: [number, number, number][] = [[0.15, 0.4, 1], [0.1, 0.85, 0.5], [1, 0.6, 0.1], [1, 0.1, 0.35]]; c.forEach((color, i) => lights.push({ pos: [-34.5 + i * 5.6 - OX, 2.4, -629.6 - OZ], color, intensity: 5, range: 9 }));
    for (const x of [-9.6, -0.83, 7.75]) lights.push({ pos: [x - OX, 0.9, -597.6 - OZ], color: [1, 0.8, 0.55], intensity: 7, range: 14, dir: [0, 0.95, -0.3], cone: 0.7 });
    lights.push({ pos: [-64 - OX, 9.3, -670 - OZ], color: [1, 0.92, 0.8], intensity: 12, range: 16, dir: [0, -1, 0], cone: 1.2 });
    lights.push({ pos: [-79.8 - OX, 8.55, -528.8 - OZ], color: [1, 0.84, 0.62], intensity: 5, range: 5, dir: [0, -1, 0], cone: 1.35 }, { pos: [-79.8 - OX, 8.6, -530.4 - OZ], color: [1, 0.86, 0.66], intensity: 5, range: 8, dir: [0, -1, 0], cone: 1.2 }); // over the doors of the hotel
    const west = [-86.4, -699, -86.13, -587.6], south = [-89.3, -584.2, 46.3, -584.7], east = [43.06, -587.8, 43.09, -712], Rr = smoothPath([26.8, -640, 26.9, -668.6, 25.2, -678.5, 20.8, -686, 14, -692.6, 6.5, -697], 6), Rl = smoothPath([33.2, -640, 33.2, -668.7, 31.4, -680.5, 26, -690.4, 18.5, -697.6], 6);
    return { geo: build(true), far: build(false), panes: arrivalPanes(), lights, solid: [ringRect(-40, -633.7, -13, -631.4), ringRect(-75.1, -628.2, -56.6, -602.6), ringRect(-75.1, -679.2, -53.4, -661.4), ...pillars(west, 10), ...pillars(south, 13), ...pillars(east, 12), ...POSTS.flatMap((t) => { const q = along(OVER, t); return [-0.96, 0.96].map((e) => ringRect(q.x - q.dz * e - 0.45, q.z + q.dx * e - 0.45, q.x - q.dz * e + 0.45, q.z + q.dx * e + 0.45)); }), ccw([...Rr, ...Rl.reduceRight<number[]>((o, _, i, a) => { if (i % 2 === 0) o.push(a[i]!, a[i + 1]!); return o; }, [])]), ...[-9.6, -0.83, 7.75].flatMap((x) => [-632, -597.5].map((z) => ringRect(x - 1.1, z - 1, x + 1.1, z + 1)))] };
  },
};
void TAU; void rect;
