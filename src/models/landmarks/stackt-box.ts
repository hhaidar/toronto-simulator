/**
 * STACKT market, the steel boxes: flat walls, roofs and openings for everything that has to stand still, and the parts that are only seen from close by as pieces that repeat:
 * trapezoid ribs, frames with their corner castings, locking rods of the doors, cross beams of the undersides, code numbers.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { doors, Face, rect, reveal, sheet, slab } from './kit.ts';
import { hall, type HallName } from './halls.ts';
import { letters } from './letters.ts';
import { GL, L } from './mats.ts';
import { pane } from './panes.ts';
import { mural, muralPiece } from './stackt-art.ts';
import { BOXES, FRONTS, G, HEAD, LINES, LONG, OX, OZ, ROOMS, SHORT, W, WIDE, Y1, YAW, type Box, type Front, type Paint, type Side } from './stackt-plan.ts';
import type { Piece } from './types.ts';

/** Ribs of a side wall repeat every 278 mm: 28 of them on 7.78 m of the picture. */
const RIB = 0.278, STEEL = { tex: 'metal_corrugated', texSize: 7.78 } as const;
type RGB = [number, number, number];
const SHADE: Record<Paint, RGB> = { black: [0.098, 0.104, 0.112], yellow: [0.66, 0.42, 0.11], pink: [0.8, 0.53, 0.55], white: [0.76, 0.76, 0.73], green: [0.07, 0.3, 0.16], blue: [0.09, 0.27, 0.5], grey: [0.3, 0.33, 0.35], rust: [0.42, 0.17, 0.07] };
const paints = Object.keys(SHADE) as Paint[], made = (what: string, o: object): Record<Paint, number> => Object.fromEntries(paints.map((p) => [p, defineMaterial(`lm.st.${what}.${p}`, { color: SHADE[p], rough: 0.55, ...o })])) as Record<Paint, number>;
/** Walls seen from afar have their ribs as a picture, smooth steel has none. */
export const RIBBED = made('rib', STEEL), PLAIN = made('steel', {});
/** Roofs lie in the sun: the low ones have gone the grey-blue of old paint. */
export const ROOF = { pale: defineMaterial('lm.st.roof.pale', { color: [0.29, 0.335, 0.365], rough: 0.75, ...STEEL }), dark: defineMaterial('lm.st.roof.dark', { color: [0.085, 0.09, 0.095], rough: 0.8, ...STEEL }) };
export const BELLY = defineMaterial('lm.st.belly', { color: [0.065, 0.055, 0.048], rough: 0.85 }), BEAM = defineMaterial('lm.st.beam', { color: [0.05, 0.053, 0.058], rough: 0.6 }), SILL = defineMaterial('lm.st.sill', { color: [0.42, 0.43, 0.44], rough: 0.45, metal: 0.6 });
export const CODE = defineMaterial('lm.st.code', { color: [0.78, 0.79, 0.78], rough: 0.7 }), STRIPE = defineMaterial('lm.st.stripe', { color: [0.78, 0.55, 0.06], rough: 0.7 }), STRIP = defineMaterial('lm.st.strip', { color: [0.7, 0.7, 0.68], rough: 0.4, emissive: [1, 0.9, 0.74], emit: 6, channel: Emit.Night });
const COOK = defineMaterial('lm.st.cook', { color: [0.66, 0.67, 0.66], rough: 0.35, metal: 0.3, noSnow: true });
const STREET = pane({ size: [1.05, 2.2], joint: [0, 0], metal: [0.05, 0.05, 0.055], tint: [0.93, 0.96, 0.95], mirror: 0.1, clear: 0.86, tilt: 0.004, bulge: 0.001 });

/** The shops from afar: rays pass it from the inside, so that the sun shines into the rooms (world/model-prims.ts). */ export const SHUT = defineMaterial('lm.st.shut', { color: [0.05, 0.055, 0.06], rough: 0.15, emissive: [1, 0.82, 0.58], emit: 0.8, channel: Emit.Night });
const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.06;
/** The four sides of a box as working planes, feet at its underside. */
export function sides(b: Box): Record<Side, Face> {
  const [dx, dz] = b.d, rx = -dz * b.w / 2, rz = dx * b.w / 2, hx = dx * b.len / 2, hz = dz * b.len / 2, P = (s: number, t: number): [number, number] => [b.x + hx * s + rx * t, b.z + hz * s + rz * t], f = (s0: number, t0: number, s1: number, t1: number): Face => Face.from(...P(s0, t0), ...P(s1, t1), b.y);
  return { r: f(-1, 1, 1, 1), b: f(1, 1, 1, -1), l: f(1, -1, -1, -1), a: f(-1, -1, -1, 1) };
}
export const SIDES: readonly Side[] = ['r', 'b', 'l', 'a'];
const inside = (b: Box, x: number, z: number): boolean => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.d[0] + dz * b.d[1]) < b.len / 2 + 0.002 && Math.abs(-dx * b.d[1] + dz * b.d[0]) < b.w / 2 + 0.002; };
/** What another box leaves to be seen of a wall: from, to, from, to … along it. */
export function seen(b: Box, f: Face): V2[] {
  const mates = BOXES.filter((o) => o !== b && o.y <= b.y + 0.12 && o.y + o.h >= b.y + b.h - 0.12), n = Math.max(1, Math.round(f.len / 0.1)), out: V2[] = []; let from = -1;
  for (let i = 0; i <= n; i++) { const u = ((i + 0.5) * f.len) / n, p = f.p(u, 0, 0.05), open = i < n && !mates.some((o) => inside(o, p[0], p[2])); if (open && from < 0) from = (i * f.len) / n; if (!open && from >= 0) { out.push([from, (i * f.len) / n]); from = -1; } }
  return out.filter(([a, c]) => c - a > 0.25);
}
/** The cut-out fronts in this wall, with the metres along it. */
export function fronts(b: Box, f: Face): { q: Front; u0: number; u1: number }[] {
  if (b.y > 1) return [];
  const on = f.nx > 0.99 ? 'e' : f.nx < -0.99 ? 'w' : f.nz > 0.99 ? 's' : f.nz < -0.99 ? 'n' : ''; if (!on) return [];
  return FRONTS.flatMap((q) => {
    const x = on === 'e' || on === 'w'; if (q.on !== on || !near(q.at, x ? f.o[0] : f.o[2])) return [];
    const u = (v: number): number => (x ? (v - f.o[2]) / f.uz : (v - f.o[0]) / f.ux), a = Math.min(u(q.from), u(q.to)), c = Math.max(u(q.from), u(q.to)); return a > -0.02 && c < f.len + 0.02 ? [{ q, u0: a, u1: c }] : [];
  });
}

const lineOf = (id: string): Face => { const l = LINES[id as keyof typeof LINES]; return Face.from(l[0], l[1], l[2], l[3], 0); };

/** Fills a cut-out: steel round it, frames, glass. What is clear goes to `glass`; without it the far model is meant, which lets the light in. */
function fill(g: Geo, glass: Geo | null, f: Face, q: Front, u0: number, u1: number, hi: boolean): void {
  const y = f.o[1], v0 = q.v0 - y, v1 = q.v1 - y, IN = -0.11;
  if (q.hall) { // the plane of the glass measured along the whole line
    const l = lineOf(q.hall), s = (l.ux * (f.p(u0, 0)[0] - l.o[0]) + l.uz * (f.p(u0, 0)[2] - l.o[2])), m = hall(q.hall as HallName);
    if (!hi) { g.use(m); sheet(g, l, rect(s, q.v0, s + u1 - u0, q.v1), [], 0.01); return; }
    doors(g, new Face(l.p(0, q.v0, IN), l.ux, l.uz, l.len), s + 0.02, s + u1 - u0 - 0.02, q.v1 - q.v0 - 0.02, 2, { frame: PLAIN.black, glass: m, pull: L.alu, lite: true });
  } else if (!hi) { g.use(SHUT); sheet(g, f, rect(u0, v0, u1, v1), [], 0); // from afar a dark window
  } else if (glass && q.kind === 'lights') {
    const n = q.n ?? 1; glass.use(STREET); glass.quad(f.p(u0, v0, IN), f.p(u1, v0, IN), f.p(u1, v1, IN), f.p(u0, v1, IN), [[0, 0], [n, 0], [n, 1], [0, 1]]);
    g.use(PLAIN.black); for (let i = 0; i <= n; i++) { const u = Math.min(u1 - 0.03, Math.max(u0 + 0.03, u0 + ((u1 - u0) * i) / n)); slab(g, f, u - 0.03, v0, u + 0.03, v1, IN - 0.04, IN + 0.05, 'tb'); } slab(g, f, u0, v0, u1, v0 + 0.06, IN - 0.04, IN + 0.05, 'lrb'); slab(g, f, u0, v1 - 0.06, u1, v1, IN - 0.04, IN + 0.05, 'lrt');
  } else if (glass && q.kind === 'duo') { // both leaves stand open into the room, a narrow light over them
    const h = v1 - 0.3; g.use(PLAIN.black); for (const u of [u0 + 0.03, u1 - 0.03]) slab(g, f, u - 0.03, v0, u + 0.03, v1, IN - 0.04, IN + 0.05, 'tb'); slab(g, f, u0, h, u1, h + 0.06, IN - 0.04, IN + 0.05, 'lr'); slab(g, f, u0, v1 - 0.05, u1, v1, IN - 0.04, IN + 0.05, 'lrt');
    glass.use(STREET); glass.quad(f.p(u0, h, IN), f.p(u1, h, IN), f.p(u1, v1, IN), f.p(u0, v1, IN), [[0, 0], [1, 0], [1, 0.1], [0, 0.1]]);
    for (const s of [0, 1]) { const u = s ? u1 - 0.07 : u0 + 0.07, w = 0.94, p = f.p(u, 0, IN - 0.05), leaf = s ? new Face([p[0] - f.nx * w, y, p[2] - f.nz * w], f.nx, f.nz, w) : new Face([p[0], y, p[2]], -f.nx, -f.nz, w); // flat against the side wall, seen from the room
      glass.quad(leaf.p(0, v0, 0.02), leaf.p(w, v0, 0.02), leaf.p(w, h, 0.02), leaf.p(0, h, 0.02), [[0, 0], [1, 0], [1, 1], [0, 1]]);
      g.use(PLAIN.black); for (const [a, c] of [[0, 0.08], [w - 0.08, w]] as const) slab(g, leaf, a, v0 + 0.01, c, h - 0.01, 0, 0.045, ''); slab(g, leaf, 0.08, v0 + 0.01, w - 0.08, v0 + 0.2, 0, 0.045, 'lr'); slab(g, leaf, 0.08, h - 0.1, w - 0.08, h - 0.01, 0, 0.045, 'lr'); g.use(L.alu); const pu = s ? 0.13 : w - 0.13; slab(g, leaf, pu - 0.014, 0.95, pu + 0.014, 1.5, 0.05, 0.08, ''); }
  }
}

/** All boxes: walls with their openings, roofs, undersides. */
export function shells(g: Geo, glass: Geo | null, hi: boolean): void {
  const D = hi ? -0.04 : 0;
  for (const b of BOXES) {
    const S = sides(b), top = b.y + b.h; let ring: V3[] = [];
    for (const k of SIDES) {
      const f = S[k], cuts = fronts(b, f); ring.push(f.p(0, b.h));
      for (const [a, c] of seen(b, f)) {
        const m = b.mural?.[k], holes = [...cuts.filter((t) => t.u0 > a - 0.1 && t.u1 < c + 0.1).map((t) => rect(t.u0, t.q.v0 - b.y, t.u1, t.q.v1 - b.y)), ...(b.hatch?.[k] ?? []).map(([p, q]) => rect(p, 1.02, q, 2.2))];
        if (b.up) { g.use(PLAIN[b.paint]); sheet(g, f, rect(a, 0, c, b.h), [], D); if (hi) lying(g, f, b); continue; }
        if (m !== undefined && !holes.length) mural(g, f, m, a, c, b.h, D, hi, RIBBED[b.paint]); else { g.use(RIBBED[b.paint]); sheet(g, f, rect(a, 0, c, b.h), holes, D); }
        if (b.y === Y1 && hi) { g.use(BEAM); g.quad(f.p(a, G - b.y - 0.02, -0.06), f.p(c, G - b.y - 0.02, -0.06), f.p(c, 0, -0.06), f.p(a, 0, -0.06)); }
      }
      for (const [p, q] of b.hatch?.[k] ?? []) hatch(g, f, p, q, b, hi);
      for (const t of cuts) {
        const loop = rect(t.u0, t.q.v0 - b.y, t.u1, t.q.v1 - b.y);
        if (hi) { g.use(PLAIN.black); reveal(g, f, loop, D, -0.1, true); g.use(SILL); slab(g, f, t.u0, G - b.y, t.u1, t.q.v0 - b.y, -0.16, 0.03); if (t.q.kind === 'duo') { g.use(STRIP); slab(g, f, (t.u0 + t.u1) / 2 - 0.6, 2.47, (t.u0 + t.u1) / 2 + 0.6, 2.51, 0.02, 0.09); g.use(PLAIN.black); slab(g, f, (t.u0 + t.u1) / 2 - 0.62, 2.512, (t.u0 + t.u1) / 2 + 0.62, 2.55, -0.04, 0.11); } }
        fill(g, glass, f, t.q, t.u0, t.u1, hi);
      }
    }
    // the roof: its ribs run across. The underside where nothing carries it over its whole length
    const [A, B, C, E] = ring as [V3, V3, V3, V3], R = b.pale ? ROOF.pale : b.paint === 'black' ? ROOF.dark : RIBBED[b.paint], q = hi ? 0.03 : 0; g.use(b.up ? PLAIN[b.paint] : R);
    const t = (p: V3): V3 => [p[0], top - q, p[2]]; g.quad(t(A), t(B), t(C), t(E), [[0, 0], [b.len, 0], [b.len, b.w], [0, b.w]]);
    if (b.y > 1) { const u = (p: V3): V3 => [p[0], b.y + (hi ? 0.13 : 0), p[2]]; g.use(BELLY); g.quad(u(E), u(C), u(B), u(A)); }
  }
}
/** A hatch: counter, flap held up by two struts, and behind it a lit kitchen as deep as the box. */
function hatch(g: Geo, f: Face, u0: number, u1: number, b: Box, hi: boolean): void {
  const D = hi ? -0.04 : 0, v0 = 1.02, v1 = 2.2, back = -b.w + 0.25, a = u0 - 0.35, c = u1 + 0.35, P = f.p.bind(f);
  g.use(COOK); g.quad(P(a, 0.12, back), P(c, 0.12, back), P(c, 2.5, back), P(a, 2.5, back)); g.quad(P(a, 0.12, D - 0.02), P(a, 0.12, back), P(a, 2.5, back), P(a, 2.5, D - 0.02)); g.quad(P(c, 0.12, back), P(c, 0.12, D - 0.02), P(c, 2.5, D - 0.02), P(c, 2.5, back)); g.quad(P(a, 2.5, back), P(c, 2.5, back), P(c, 2.5, D - 0.02), P(a, 2.5, D - 0.02)); g.use(BELLY); g.quad(P(a, 0.12, D - 0.02), P(c, 0.12, D - 0.02), P(c, 0.12, back), P(a, 0.12, back));
  g.use(STRIP); g.quad(P(u0, 2.49, -0.5), P(u0, 2.49, -0.62), P(u1, 2.49, -0.62), P(u1, 2.49, -0.5)); g.use(SILL); slab(g, f, a, 0.12, c, 0.92, back, back + 0.62); slab(g, f, u0 - 0.04, v0 - 0.05, u1 + 0.04, v0, -0.4, 0.32);
  if (!hi) return; g.use(PLAIN[b.paint]); reveal(g, f, rect(u0, v0, u1, v1), D, -0.09, true); slab(g, f, a, 1.6, c, 2.35, back, back + 0.5); // hood
  const n = [P(u0, v1, 0.02), P(u1, v1, 0.02), P(u1, v1 + 0.3, 1.02), P(u0, v1 + 0.3, 1.02)] as [V3, V3, V3, V3]; g.quad2(...n); g.use(L.panelGrey); for (const u of [u0 + 0.04, u1 - 0.04]) { const p = P(u, v0 + 0.5, 0.01), q = P(u, v1 + 0.26, 0.92); g.cylinder(p, q, 0.012, 0.012, 5, false); }
  g.use(SILL); slab(g, f, u0 + 0.2, v0, u0 + 0.5, v0 + 0.24, -0.35, -0.1); slab(g, f, u1 - 0.55, v0, u1 - 0.3, v0 + 0.3, -0.35, -0.12);
}
/** A box on its end: the ribs of its walls lie level. */
function lying(g: Geo, f: Face, b: Box): void {
  g.use(PLAIN[b.paint]); const n = Math.floor((b.h - 0.5) / RIB), v0 = (b.h - n * RIB) / 2, a = 0.17, c = f.len - 0.17;
  for (let i = 0; i < n; i++) { const v = v0 + i * RIB, q = (y: number, d: number): [V3, V3] => [f.p(a, y, d), f.p(c, y, d)], P = [q(v, -0.036), q(v + 0.07, -0.036), q(v + 0.138, -0.002), q(v + 0.21, -0.002), q(v + RIB, -0.036)]; for (let k = 0; k < 4; k++) g.quad(P[k]![0], P[k]![1], P[k + 1]![1], P[k + 1]![0]); }
  for (const [u0, v, u1, w] of [[0, 0, 0.16, b.h], [f.len - 0.16, 0, f.len, b.h], [0.16, 0, f.len - 0.16, 0.12], [0.16, b.h - 0.12, f.len - 0.16, b.h]] as const) slab(g, f, u0, v, u1, w, -0.05, 0);
}

/** Depth of the steel over one rib. */
const RIBS: readonly V2[] = [[0, -0.036], [0.07, -0.036], [0.138, -0.002], [0.21, -0.002]];
/** Four ribs of a side wall, 1.112 m, from its outer face inwards; the middle of its foot at the origin. */
function ribs(m: number): Geo {
  const g = new Geo().use(m), y0 = 0.17, y1 = TOP, n = 4; for (let i = 0; i < n; i++) { const x = (i - n / 2) * RIB, P: V2[] = [[x, -0.036], [x + 0.07, -0.036], [x + 0.138, -0.002], [x + 0.21, -0.002], [x + RIB, -0.036]]; for (let k = 0; k < 4; k++) { const [a, d] = P[k]!, [c, e] = P[k + 1]!; g.quad([a, y0, d], [c, y0, e], [c, y1, e], [a, y1, d]); } } return g;
}
const TOP = 2.896 - 0.075;
/** Frame of a box: posts, sills and headers, corner castings with their holes. Its middle at the origin, length along z. `gone`: long sills that are cut away because two boxes are one room there: 1 = towards +x, 2 = towards −x. */
function frame(m: number, len: number, castings: boolean, gone = 0): Geo {
  const g = new Geo().use(m), X = WIDE / 2, Z = len / 2, H = 2.896, bar = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, skip = ''): void => { g.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, skip); };
  for (const s of [-1, 1]) {
    if (!(gone & (s > 0 ? 1 : 2))) bar(Math.min(s * X, s * (X - 0.06)), 0.02, -Z + 0.12, Math.max(s * X, s * (X - 0.06)), 0.17, Z - 0.12, 'zZ'); bar(Math.min(s * X, s * (X - 0.06)), H - 0.075, -Z + 0.12, Math.max(s * X, s * (X - 0.06)), H - 0.012, Z - 0.12, 'zZ');
    for (const e of [-1, 1]) { const z = e * (Z - 0.07); bar(s > 0 ? X - 0.11 : -X, 0.1, z - 0.07, s > 0 ? X : -X + 0.11, H - 0.1, z + 0.07, 'yY'); }
  }
  for (const e of [-1, 1]) { const a = e > 0 ? Z - 0.06 : -Z, b = a + 0.06; bar(-X + 0.11, 0.02, a, X - 0.11, 0.17, b, 'xX'); bar(-X + 0.11, H - 0.13, a, X - 0.11, H - 0.012, b, 'xX'); }
  for (const s of [-1, 1]) for (const e of [-1, 1]) for (const t of [0, 1]) {
    const x = s * (X - 0.081 + 0.004), y = t ? H - 0.059 + 0.003 : 0.059 - 0.003, z = e * (Z - 0.089 + 0.004); g.use(m); g.box(x, y, z, 0.162, 0.118, 0.178, '');
    if (castings) { g.use(BEAM); const xs = s * (X + 0.0055), zs = e * (Z + 0.0055), w = 0.04, h = 0.026; if (s > 0) g.quad([xs, y - h, z + w], [xs, y - h, z - w], [xs, y + h, z - w], [xs, y + h, z + w]); else g.quad([xs, y - h, z - w], [xs, y - h, z + w], [xs, y + h, z + w], [xs, y + h, z - w]); if (e > 0) g.quad([x - w * 0.8, y - h, zs], [x + w * 0.8, y - h, zs], [x + w * 0.8, y + h, zs], [x - w * 0.8, y + h, zs]); else g.quad([x + w * 0.8, y - h, zs], [x - w * 0.8, y - h, zs], [x - w * 0.8, y + h, zs], [x + w * 0.8, y + h, zs]); }
  }
  if (castings) for (const e of [-1, 1]) for (let i = 0; i < 12; i++) { g.use(i % 2 ? STRIPE : BEAM); const w = 0.055, x = -0.33 + i * w, z = e * (Z + 0.004), q = (dx: number, y: number): V3 => [x + dx, y, z], a = q(0, H - 0.115), b = q(w, H - 0.115), c = q(w + 0.03, H - 0.03), d = q(0.03, H - 0.03); if (Math.abs(x) < 0.2) continue; if (e > 0) g.quad(a, b, c, d); else g.quad(b, a, d, c); }
  return g;
}
/** Two leaves of a cargo door with four locking rods, seen from outside; on a wall whose foot is the origin. */
function rods(m: number): Geo {
  const g = new Geo().use(m), f = new Face([-WIDE / 2, 0, 0], 1, 0, WIDE); for (const [a, b] of [[0.13, 1.205], [1.233, 2.308]] as const) { slab(g, f, a, 0.19, b, 2.76, -0.04, -0.01); g.use(BEAM); for (const v of [0.45, 1.0, 1.65, 2.35]) for (const u of [a - 0.02, b - 0.02]) if (u < 0.3 || u > 2.2) slab(g, f, u - 0.03, v - 0.06, u + 0.05, v + 0.06, -0.01, 0.012); g.use(m); }
  for (const u of [0.45, 0.93, 1.51, 1.99]) { g.use(L.panelGrey); g.cylinder(f.p(u, 0.1, 0.02), f.p(u, 2.84, 0.02), 0.017, 0.017, 6, false); for (const v of [0.13, 2.8]) slab(g, f, u - 0.05, v - 0.035, u + 0.05, v + 0.035, 0, 0.045); for (const v of [0.8, 1.9]) slab(g, f, u - 0.04, v - 0.03, u + 0.04, v + 0.03, -0.01, 0.042); slab(g, f, u, 1.02, u + (u < 1.2 ? 0.36 : -0.36), 1.055, 0.02, 0.04); }
  return g;
}
/** Cross beams under a box that one can look at from below. */
function belly(len: number): Geo { const g = new Geo().use(BELLY); for (let z = -len / 2 + 0.36; z < len / 2 - 0.3; z += 0.42) g.box(0, 0.075, z, WIDE - 0.13, 0.11, 0.045, 'xXY'); return g; }
/** Owner's letters, number and kind of box from top to bottom, white on the steel; its upper left corner at the origin. */
function code(t: string, kind: string): Geo { const g = new Geo(), f = new Face([0, 0, 0.006], 1, 0, 1); [...t].forEach((c, i) => { if (c !== ' ') letters(g, f, 'sans', c, 0, -0.12 - i * 0.125, 0.1, { depth: 0, face: CODE, side: CODE, center: true }); }); [...kind].forEach((c, i) => letters(g, f, 'sans', c, 0.17, -0.12 - i * 0.125, 0.1, { depth: 0, face: CODE, side: CODE, center: true })); return g; }

/** What repeats, handed over by paint and size. */
export function boxPieces(): Piece[] {
  const R = new Map<Paint, [number, number, number, number][]>(), F = new Map<string, [number, number, number, number][]>(), rod: [number, number, number, number][] = [], under: Record<'long' | 'short', [number, number, number, number][]> = { long: [], short: [] }, codes: [number, number, number, number][][] = [[], [], []], painted: Piece[] = [];
  const add = <K>(m: Map<K, [number, number, number, number][]>, k: K, v: [number, number, number, number]): void => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  BOXES.forEach((b, i) => {
    const S = sides(b); if (b.up || b.h < 2.8) return; const yaw = Math.atan2(b.d[0], b.d[1]), size = b.len > 11 ? 'long' : b.len > 8 ? 'gate' : b.len > 5 ? 'short' : 'hut'; if (size !== 'hut') { const within = (e: number): boolean => { const x = b.x + e * Math.cos(yaw) * WIDE / 2, z = b.z - e * Math.sin(yaw) * WIDE / 2; return b.y < 1 && ROOMS.some((r) => x > r.x0 + 0.1 && x < r.x1 - 0.1 && z > r.z0 + 0.1 && z < r.z1 - 0.1); }; add(F, `${size}.${b.paint}.${(within(1) ? 1 : 0) + (within(-1) ? 2 : 0)}`, [b.x, b.y, b.z, yaw]); } if (b.y > 1 && size !== 'gate' && size !== 'hut') under[size].push([b.x, b.y, b.z, yaw]);
    for (const k of SIDES) {
      const f = S[k], at = (u: number, v: number, d = 0): [number, number, number, number] => { const p = f.p(u, v, d); return [p[0], p[1], p[2], Math.atan2(-f.uz, f.ux)]; }, cuts = fronts(b, f); if (b.rods === k) { rod.push(at(f.len / 2, 0)); continue; } if (b.mural?.[k] !== undefined && !b.hatch?.[k]) { const q = f.p(f.len / 2, 0); painted.push({ id: `st-mural-${b.mural[k]}-${i}`, lods: [muralPiece(b.mural[k]!, f.len, b.h, RIBS, PLAIN[b.paint])], maxDist: 34, at: [[q[0], q[1], q[2], Math.atan2(-f.uz, f.ux)]] }); continue; }
      for (const [a, c] of seen(b, f)) {
        const s0 = Math.max(a, 0.14), s1 = Math.min(c, f.len - 0.14); let free: V2[] = [[s0, s1]]; for (const t of [...cuts, ...(b.hatch?.[k] ?? []).map(([u0, u1]) => ({ u0, u1 }))]) free = free.flatMap(([p, q]): V2[] => (t.u1 < p || t.u0 > q ? [[p, q]] : [[p, t.u0], [t.u1, q]])); const wide = RIB * 4;
        for (const [p, q] of free) { const n = Math.floor((q - p + 0.03) / wide), rest = (q - p - n * wide) / 2; for (let j = 0; j < n; j++) add(R, b.paint, at(p + rest + (j + 0.5) * wide, 0)); }
        if ((b.code || b.y > 1) && !cuts.length && f.len > 2 && (k === 'l' || k === 'r' ? c > f.len - 0.4 : true)) codes[(i + SIDES.indexOf(k)) % 3]!.push(at(f.len - 0.38, 2.7));
      }
    }
  });
  const out: Piece[] = []; for (const [p, at] of R) out.push({ id: `st-ribs-${p}`, lods: [ribs(PLAIN[p])], maxDist: 34, at }); for (const [k, at] of F) { const [size, p, no] = k.split('.') as [string, Paint, string], q = +no, len = size === 'long' ? LONG : size === 'gate' ? 9.6 : SHORT; out.push({ id: `st-frame-${size}-${p}${q || ''}`, lods: [frame(PLAIN[p], len, true, q), frame(PLAIN[p], len, false, q)], lodDist: [28], maxDist: 130, at }); }
  out.push({ id: 'st-rods', lods: [rods(PLAIN.black)], maxDist: 60, at: rod }, { id: 'st-belly-long', lods: [belly(LONG)], maxDist: 45, at: under.long }, { id: 'st-belly-short', lods: [belly(SHORT)], maxDist: 45, at: under.short });
  ['STKU 281904 3', 'STKU 416072 8', 'STKU 109355 1'].forEach((t, i) => { if (codes[i]!.length) out.push({ id: `st-code-${i}`, lods: [code(t, '45G1')], maxDist: 40, at: codes[i]! }); });
  return [...out, ...painted];
}
/** World rings of what stands on the ground, neighbours joined by the way they are listed. */
export const ground = (): Box[] => BOXES.filter((b) => b.y < 1);
export { GL, HEAD, OX, OZ, W, YAW };
