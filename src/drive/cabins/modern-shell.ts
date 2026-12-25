/**
 * What the cabins of modern.ts share in shape, never in looks: how a dashboard is drawn out of its cross-section, doors, pillars, headliner, mirror, seats and what lies behind them. The measures are those of `car()` in ../cockpit.ts,
 * so that everything stays inside the bodies; paints, seams, patterns and fittings come from a `Look`.
 */
import { Geo, m4, v3, type V3 } from '../../core/geo.ts';
import { type Cabin, WHEEL } from '../../models/vehicles/kit/cabins.ts';
import { at, board, C, hubOf, mix, RAKE, smooth } from '../cockpit.ts';
import { brim, ceilingOf, cover, type Glazed, greenhouse, headliner, visor } from './greenhouse.ts';
import { area, by, comb, dot, frame, grille, holes, line, outline, pad, say, slab, stitch, wire } from './modern-kit.ts';

export interface Shell { c: Cabin; hx: number; hy: number; hz: number; W: number; sill: number; H: number; dy: number; dz: number; zs: number; /** Depth of the dashboard up to the glass. */ wide: number; /** Half its width. */ X: number; floor: number; two: boolean; zB: number; zC: number; zt: number; top: number; low: number; hw(y: number): number; pane(y: number): number; back(y: number): number; roof(z: number): number; /** Where the eyes are. */ eye: V3 }
export function shellOf(c: Cabin): Shell {
  const [hx, hy, hz, row] = c.hip, [W, nar, sill, H] = c.shell, [zs, slope, dy, dz] = c.screen, [zt, ts] = c.tail, top = c.back ?? H, hw = (y: number): number => W - nar * Math.max(0, y - sill);
  return { c, hx, hy, hz, W, sill, H, dy, dz, zs, wide: Math.min(0.62, dz - zs), X: hw(dy) + 0.035, floor: Math.max(0.12, hy - 0.34), two: row > 0, zB: c.tail[2] > zt ? Math.min(hz + 0.33, zt - 0.05) : c.tail[2], zC: c.tail[3] > zt ? zt - 0.2 : c.tail[3], zt, top, low: c.more[0], hw,
    pane: (y) => zs + slope * (y - dy), back: (y) => zt + ts * (y - sill), roof: (z) => mix(H, Math.min(H, top), smooth(hz + 0.15, hz + row, z)) - (row ? 0.1 * smooth(hz + row + 0.1, zt, z) : 0), eye: [-hx, Math.min(hy + 0.665, H - 0.07), hz + 0.02] };
}

/** One step of the cross-section of a dashboard, from the knees up and over to the glass: metres above its edge, behind it, and what it is made of up to the next step. The same step twice makes a sharp edge. */
export type Step = readonly [number, number, number | ((x: number) => number)];
/** A point of the dashboard: x, and which step, with fractions between two. */ export type Skin = (x: number, q: number) => V3;
/** `shape` moves a point of the cross-section depending on where along the dashboard it is. */
export function dash(g: Geo, s: Shell, steps: readonly Step[], shape: (x: number, y: number, z: number) => readonly [number, number] = (_, y, z) => [y, z], cols = 46): Skin {
  const { X, dy, dz, wide } = s, last = steps[steps.length - 1]!, all: Step[] = [...steps, [0.013, -wide * 0.55, last[2]], [-0.002, -wide + 0.03, last[2]], [-0.004, -wide + 0.012, C.gap], [-0.045, -wide - 0.05, C.gap], [-0.26, -wide - 0.38, C.gap]];
  const P = (x: number, y: number, z: number): V3 => { const t = Math.min(1, Math.abs(x) / X), [a, b] = shape(x, y, z); return [x, dy + a, dz + b + 0.05 * t ** 4 * smooth(-0.45, -0.1, z) + (z < -wide + 0.034 ? 0.05 * t ** 3 : 0)]; }, xs = Array.from({ length: cols + 1 }, (_, i) => mix(-X, X, i / cols));
  g.loft(all.map(([y, z]) => xs.map((x) => P(x, y, z))), { mat: (i, j) => { const k = all[j]![2]; return typeof k === 'number' ? k : k((xs[i]! + xs[i + 1]!) / 2); } });
  return (x, q) => { const j = Math.max(0, Math.min(all.length - 2, Math.floor(q))), t = q - j, a = all[j]!, b = all[j + 1]!; return P(x, mix(a[0], b[0], t), mix(a[1], b[1], t)); };
}
/** Which way a skin looks. */ export const out = (S: Skin, x: number, q: number): V3 => v3.norm(v3.cross(v3.sub(S(x + 0.004, q), S(x - 0.004, q)), v3.sub(S(x, q + 0.02), S(x, q - 0.02))));
/** A line along a skin from x to x, or across it from step to step; what is put there finds out by itself how the skin lies. */
export function run(S: Skin, x0: number, q0: number, x1: number, q1: number, n: number, put: (pts: V3[], up: (i: number) => V3) => void): void { const N: V3[] = [], P = Array.from({ length: n + 1 }, (_, i): V3 => { const x = mix(x0, x1, i / n), q = mix(q0, q1, i / n); N.push(out(S, x, q)); return S(x, q); }); put(P, (i) => N[Math.min(n, i)]!); }
/** A seam: a joint, and thread on both sides of it. `d` = how far beside, in steps. */
export function seam(g: Geo, S: Skin, x0: number, x1: number, q: number, d: number, thread: number, n = 30): void { run(S, x0, q, x1, q, n, (p, u) => line(g, p, u, 0.0016, C.gap)); for (const k of d ? [-d, d] : []) run(S, x0, q + k, x1, q + k, n, (p, u) => stitch(g, p, u, thread)); }
/** Puts something flat onto a skin: its matrix at x and q, `lift` metres above. */
export function onto(S: Skin, x: number, q: number, lift = 0): number[] { const n = out(S, x, q), r = v3.norm(v3.sub(S(x + 0.004, q), S(x - 0.004, q))), u = v3.cross(n, r), p = v3.add(S(x, q), v3.scale(n, lift)); return [...r, 0, ...u, 0, ...n, 0, ...p, 1]; }

export interface SeatLook { main: number; insert: number; thread: number; /** What is sewn into the middle. */ sewn: 'plain' | 'pleats' | 'hex' | 'diamonds' | 'bars'; /** How far the sides stand up, metres. */ sides: number; piping?: number; /** Backrest and head in one piece. */ shell?: boolean }
/** An upholstered part along its own +Y that looks along -Z: `rows` are place, half width, thickness, height of the sides, how far forward. */
function cushion(g: Geo, m: number[], w: number, rows: readonly (readonly [number, number, number, number, number])[], k: SeatLook, sewn: readonly [number, number]): void {
  const front: readonly [number, number, number][] = [[1, 0.5, 0], [0.985, 0.08, 0.35], [0.93, 0, 0.92], [0.84, 0, 1], [0.74, 0, 0.72], [0.63, 0, 0.1], [0.585, 0.05, 0], [0.54, -0.02, 0], [0.3, -0.05, 0], [0, -0.06, 0]], ring = [...front, ...front.slice(0, -1).reverse().map(([u, z, b]): [number, number, number] => [-u, z, b]), [-0.93, 0.96, 0], [-0.4, 1, 0], [0.4, 1, 0], [0.93, 0.96, 0]] as [number, number, number][];
  const at_ = ([y, h, d, b, f]: readonly [number, number, number, number, number], [u, z, q]: readonly [number, number, number]): V3 => m4.point(m, [u * h * w, y, z * d - q * b - f]), n = front.length * 2 - 1; g.loft(rows.map((r) => ring.map((p) => at_(r, p))), { closed: true, mat: (i) => (i >= 6 && i < 12 ? k.insert : k.main) });
  const row = (y: number): readonly [number, number, number, number, number] => { let i = 1; while (i < rows.length - 1 && rows[i]![0] < y) i++; const a = rows[i - 1]!, b = rows[i]!, t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0] || 1))); return a.map((x, j) => mix(x, b[j]!, t)) as unknown as readonly [number, number, number, number, number]; }, S = (u: number, y: number): V3 => at_(row(y), [u, u > 0.3 || u < -0.3 ? mix(-0.05, -0.02, (Math.abs(u) - 0.3) / 0.24) : -0.055, 0]), up: V3 = v3.norm(v3.sub(m4.point(m, [0, 0, -1]), m4.point(m, [0, 0, 0])));
  const [y0, y1] = sewn, thread = (pts: V3[], wide = 0.0016): void => line(g, pts, up, wide, k.thread, 0.0016); if (n) for (const x of [-0.585, 0.585]) { const pts = Array.from({ length: 9 }, (_, i): V3 => at_(row(mix(y0 - 0.02, y1 + 0.02, i / 8)), [x, 0.02, 0])); if (k.piping !== undefined) line(g, pts, up, 0.005, k.piping, 0.003); else stitch(g, pts.map((p) => v3.add(p, [Math.sign(x) * 0.012, 0, 0])), up, k.thread); }
  if (k.sewn === 'pleats' || k.sewn === 'bars') for (let y = y0; y <= y1 + 1e-6; y += k.sewn === 'bars' ? 0.075 : 0.042) line(g, [S(-0.54, y), S(-0.27, y), S(0, y), S(0.27, y), S(0.54, y)], up, k.sewn === 'bars' ? 0.003 : 0.0024, k.sewn === 'bars' ? k.thread : C.gap, 0.0012);
  if (k.sewn === 'diamonds') for (let i = -5; i <= 9; i++) for (const d of [-1, 1]) { const f = (u: number): number => y0 + i * 0.052 + (d * u + 0.54) * w * 1.1, pts: V3[] = []; for (let j = 0; j <= 8; j++) { const u = mix(-0.54, 0.54, j / 8), y = f(u); if (y >= y0 && y <= y1) pts.push(S(u, y)); } if (pts.length > 1) thread(pts); }
  if (k.sewn === 'hex') for (const [p, q] of comb(0.033, -0.56 * w, y0, 0.56 * w, y1)) thread([S(p[0] / w, p[1]), S(q[0] / w, q[1])]);
}
/** A seat around the hips at `p`, `w` wide. Without a head (`low`) it ends below the eyes, so that a driver can look back over it. */
export function seat(g: Geo, p: V3, w: number, k: SeatLook, low = false, belt = 0): void {
  const m = by(at(...p), 0, 0, 0, 0.331), h = w / 2, b = k.sides, top = low ? 0.4 : k.shell ? 0.84 : 0.6, z = -0.165;
  cushion(g, m, h, [[-0.16, 0.86, 0.1, b * 0.3, z], [-0.05, 0.94, 0.11, b * 0.9, z], [0.08, 0.98, 0.115, b, z - 0.004], [0.2, 1, 0.115, b, z + 0.004], [0.32, 1, 0.11, b * 0.95, z - 0.004], ...(k.shell && !low ? ([[0.44, 0.98, 0.1, b * 0.8, z - 0.01], [0.53, 0.86, 0.095, b * 0.5, z - 0.012], [0.6, 0.62, 0.09, b * 0.3, z - 0.008], [0.72, 0.56, 0.085, b * 0.25, z], [0.8, 0.5, 0.07, b * 0.1, z - 0.004]] as const) : ([[top - 0.09, 0.96, 0.1, b * 0.7, z - 0.008], [top - 0.03, 0.86, 0.085, b * 0.35, z - 0.014]] as const)), [top - 0.006, k.shell && !low ? 0.4 : 0.74, 0.05, 0, z - 0.03], [top, k.shell && !low ? 0.3 : 0.66, 0.004, 0, z - 0.055]], k, [0, top - 0.1]);
  const q = by(at(p[0], p[1] - 0.135, p[2] + 0.1), 0, 0, 0, Math.PI / 2 + 0.09); cushion(g, q, h, [[-0.6, 0.9, 0.02, 0, -0.075], [-0.595, 0.92, 0.06, 0, -0.03], [-0.565, 0.95, 0.1, b * 0.25, -0.006], [-0.5, 0.98, 0.12, b * 0.6, 0.004], [-0.3, 1, 0.13, b * 0.8, 0], [-0.1, 1, 0.13, b * 0.7, -0.012], [0.04, 0.95, 0.12, b * 0.4, -0.02]], k, [-0.53, -0.07]);
  pad(g, at(p[0], p[1] - 0.29, p[2] - 0.14), w * 0.86, 0.09, 0.42, 0.02, C.hard); if (low) return; if (!k.shell) { pad(g, by(m, 0, 0.72, 0.135, -0.08), 0.265, 0.17, 0.085, [0.05, 0.05, 0.036], k.main, 3); for (const x of [-0.055, 0.055]) g.append(new Geo().use(C.alloy).cylinder([x, 0.57, 0.16], [x, 0.67, 0.15], 0.0055, 0.0055, 8, false), m); }
  if (belt) { const x = p[0] + (belt * h) + belt * 0.012; pad(g, at(x, p[1] - 0.07, p[2] - 0.02, -0.2), 0.022, 0.1, 0.045, 0.007, C.hard); board(g, at(x, p[1] - 0.019, p[2] - 0.03, -Math.PI / 2 - 0.2), -0.007, -0.014, 0.007, 0.014, C.redline, 0.001); }
}

export interface Look {
  kind: Glazed;
  door: { low: number; insert: number; arm: number; band: number; top: number; thread: number; /** Small parts: handle, frames. */ metal: number; /** A strip of light under the band. */ glow?: number; speaker?: number; /** What is sewn into the panel. */ sewn?: 'hex' | 'pleats' };
  roof: number; pillar: number; floor: number; seats: SeatLook; /** Glass over the seats: from where to where. */ glass?: readonly [number, number]; /** A cloth of thin lines before the panes behind the driver, as dark as tinted glass. */ shade?: number; /** The wall behind two seats. */ wall?: number;
}
const inward = (side: number): number => (side < 0 ? Math.PI / 2 : -Math.PI / 2);
function door(g: Geo, s: Shell, side: number, k: Look): void {
  const { hw, dy, dz, sill, floor, hy, hz, two, zB } = s, d = k.door, z1 = two ? s.zC + 0.5 : s.low < 5 ? hz + 0.75 : s.zt, n = two ? 20 : 14, arm = Math.min(hy + 0.2, sill - 0.12), f = floor;
  const P: readonly (readonly [number, number, number])[] = [[f, -0.03, d.low], [f + 0.05, -0.032, d.low], [f + 0.052, -0.074, d.low], [f + 0.17, -0.09, d.low], [f + 0.178, -0.082, C.gap], [f + 0.16, -0.04, d.low], [arm - 0.09, -0.035, d.low], [arm - 0.05, -0.058, d.arm], [arm - 0.035, -0.115, d.arm], [arm - 0.004, -0.127, d.arm], [arm + 0.009, -0.118, d.arm], [arm + 0.012, -0.096, d.arm], [arm + 0.016, -0.054, d.insert], [sill - 0.106, -0.044, C.gap], [sill - 0.104, -0.05, d.band], [sill - 0.104, -0.05, d.band], [sill - 0.066, -0.053, d.band], [sill - 0.066, -0.053, C.gap], [sill - 0.063, -0.044, d.top], [sill - 0.045, -0.046, d.top], [sill - 0.012, -0.037, d.top], [sill, -0.012, d.top], [sill + 0.004, 0.06, d.top]];
  const glass = brim(k.kind); const z0 = s.pane(dy) - 0.06;
  // the top of the door stays under the edge of the panes, also where the body narrows in front of the windscreen's corner
  const low = (y: number, z: number): number => y - Math.max(0, sill - 0.002 + (glass(z).front ? 0.03 : 0) - glass(z).y) * smooth(sill - 0.1, sill, y), wide = (x: number, y: number, z: number): number => (y > sill - 0.1 ? Math.min(x, glass(z).x - 0.006 - 0.5 * Math.max(0, sill - y)) : x);
  const rest = (z: number): number => smooth(dz - 0.06, dz + 0.1, z) * (two ? 1 - 0.75 * smooth(0.04, 0, Math.abs(z - zB - 0.05)) : 1), X = (x: number, y: number, z: number): number => side * wide(hw(y) + (x < -0.054 ? mix(-0.045, x, rest(z)) : x), y, z);
  g.loft(P.map(([y, x]) => Array.from({ length: n + 1 }, (_, i): V3 => { const z = mix(z0, z1, side < 0 ? 1 - i / n : i / n); return [X(x, y, z), low(y, z), z]; })), { mat: (_, j) => P[j]![2] });
  const N: V3 = [-side, 0, 0], way = (y: number, x: number, a: number, b: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => { const z = mix(a, b, i / 12); return [side * wide(hw(y) + x, y, z), low(y, z), z]; }); for (const y of [sill - 0.05, sill - 0.056]) if (y > sill - 0.053) stitch(g, way(y, -0.0455, z0 + 0.1, z1 - 0.05), N, d.thread); line(g, way(sill - 0.1085, -0.0485, z0 + 0.1, z1 - 0.05), N, 0.004, d.glow ?? d.metal, 0.0016);
  if (two) { line(g, [[side * (hw(sill) - 0.0452), sill - 0.012, zB + 0.05], [side * (hw(arm) - 0.0452), arm + 0.02, zB + 0.05], [side * (hw(f) - 0.0452), f + 0.02, zB + 0.05]], N, 0.004, C.gap, 0.002); }
  { // opener, handle to pull it shut, window switches, loudspeaker
    const zm = dz + 0.2, yo = (arm + sill - 0.1) / 2 + 0.012, m = at(side * (hw(yo) - 0.0475), yo, zm, 0, inward(side)); slab(g, by(m, 0, 0, 0.004), 0.135, 0.036, 0.016, 0.006, 0.002, C.hard, C.gap); pad(g, by(m, side * 0.006, 0, 0.011, 0, -side * 0.12), 0.1, 0.017, 0.009, 0.004, d.metal);
    for (let i = 0; i < (side < 0 ? 4 : 1); i++) { const x = hw(arm) - (i % 2 ? 0.105 : 0.082) - 0.005, z = dz + 0.22 + (i >> 1) * 0.052; pad(g, by(at(side * x, arm + 0.0165, z), 0, 0, 0, 0.13), 0.017, 0.009, 0.036, [0.004, 0.004, 0.006], C.gloss); }
    { const lo = arm + 0.022, hi = sill - 0.112, D = (y: number, z: number): V3 => [side * (hw(y) + mix(-0.0525, -0.0445, (y - arm - 0.016) / (sill - 0.122 - arm))), y, z], za = dz + 0.05, zb = two ? zB + 0.02 : z1 - 0.03, clear = (z: number, y: number): boolean => Math.abs(z - zm - 0.004) > 0.062 || Math.abs(y - yo) > 0.014;
      if (d.sewn === 'pleats') for (let z = za + 0.03; z < zb; z += 0.046) { if (Math.abs(z - zm) < 0.085) continue; line(g, [D(lo, z), D((lo + hi) / 2, z), D(hi, z)], N, 0.0028, C.gap, 0.0012); }
      if (d.sewn === 'hex') for (const [p, q] of comb(0.026, za, lo, zb, hi)) if (clear((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) line(g, [D(p[1], p[0]), D(q[1], q[0])], N, 0.0022, d.thread, 0.0012); }
    const r = Math.min(0.078, (arm - 0.1 - f - 0.17) / 2 - 0.006), ys = arm - 0.11 - r, q = at(side * (hw(ys) - 0.038), ys, dz + 0.05, 0, inward(side)); if (r > 0.03) { dot(g, q, 0, 0, r, d.speaker ?? C.hard, 0.003, 28); holes(g, by(q, 0, 0, 0.003), r * 0.94, 0.011, C.gap); wire(g, q, r, 0.0022, d.metal, 0.004); }
  }
}
/** Everything but dashboard, console and wheel. */
export function shell(g: Geo, s: Shell, k: Look): void {
  const { hx, hy, hz, W, sill, H, dy, floor, two, zB, zC, zt, low, hw, pane, back, roof } = s, rowZ = hz + s.c.hip[3], house = greenhouse(g, k.kind, { post: k.pillar, seal: C.gap, door: k.door.top, dash: C.gap, shelf: two ? C.gap : k.floor }), over = ceilingOf(k.kind);
  for (const side of [-1, 1]) {
    door(g, s, side, k); for (const i of two ? [1, 2] : low < 5 ? [1] : []) cover(g, house, over, side, i, sill + 0.02, k.pillar);
    { // the belt and its guide
      const z = (y: number): number => { const [a, b] = house.post(1, y); return (a + b) / 2; }, y = sill + 0.25 < H - 0.16 ? sill + 0.25 : H - 0.16, zg = low < 5 ? z(y) : s.zB, x = (h: number, q: number): number => house.at(h, q) || hw(h) - 0.03, a: V3 = [side * (x(y, zg) - 0.03), y, zg], b: V3 = [side * (hw(sill) - 0.075), sill - 0.3, low < 5 ? z(sill) + 0.02 : zg], w = 0.024, Q = (q: V3, d: number): V3 => [q[0], q[1], q[2] + d]; g.use(C.black); if (side < 0) g.quad(Q(a, w), Q(b, w), Q(b, -w), Q(a, -w)); else g.quad(Q(a, -w), Q(b, -w), Q(b, w), Q(a, w)); pad(g, at(side * (x(y, zg) - 0.02), y + 0.01, zg, 0, inward(side)), 0.06, 0.05, 0.022, 0.009, C.hard);
    }
    if (k.shade !== undefined && two) { const a = zB + 0.06, b = zC - 0.02, n = 90; g.use(k.shade); for (let i = 0; i < n; i++) { const y = mix(sill, roof(b) - 0.05, i / n), h = ((roof(b) - 0.05 - sill) / n) * 0.62, x0 = side * (hw(y) - 0.012), x1 = side * (hw(y + h) - 0.012), e = side * 0.045 /* (the body narrows towards the rear) */; if (side < 0) g.quad([x0 - e, y, b], [x0, y, a], [x1, y + h, a], [x1 - e, y + h, b]); else g.quad([x0, y, a], [x0 - e, y, b], [x1 - e, y + h, b], [x1, y + h, a]); } }
    if (side > 0) { const P = (z: number, x: number, d: number): V3 => { const p = over.X(0.05, z); return [-p[0] - x, p[1] - d, z]; }; let q = hz - 0.2; while (over.wide(q) < 0.44 && q < hz + 0.2) q += 0.01; /* (in a low car the headliner begins far back) */ g.append(new Geo().use(k.roof).tube([P(q, 0, -0.006), P(q + 0.03, 0.012, 0.026), P(q + 0.12, 0.014, 0.034), P(q + 0.21, 0.012, 0.026), P(q + 0.24, 0, -0.006)], 0.0095, 8)); }
  }
  { // headliner with visors, lamps and what one presses up there
    const z0 = over.z0; headliner(g, over, k.roof, k.glass && { a: k.glass[0], b: k.glass[1], w: over.wide(k.glass[0]) * 0.8, frame: C.soft });
    for (const x of [-hx - 0.01, hx + 0.01]) { const v = visor(g, over, x, 0.34, 0.15, k.roof, C.hard), a = 0.078; v.patch(-a, 0.032, a, 0.034, C.gap); v.patch(-a, 0.12, a, 0.122, C.gap); v.patch(-a, 0.034, 0.002 - a, 0.12, C.gap); v.patch(a - 0.002, 0.034, a, 0.12, C.gap); const e = v.w / 2 - 0.022; if (e > 0.13) { v.patch(e - 0.043, 0.05, e, 0.076, C.lining); v.patch(e - 0.041, 0.052, e - 0.002, 0.057, C.grey, 0.0014); for (const t of [0.061, 0.065, 0.069]) v.patch(e - 0.039, t, e - 0.004, t + 0.0016, C.grey, 0.0014); } }
    const m = at(0, over.high(z0 + 0.15) + 0.004, z0 + 0.15, Math.PI / 2 + Math.atan2(over.high(z0 + 0.2) - over.high(z0 + 0.1), 0.1)); slab(g, by(m, 0, 0, 0.014), 0.19, 0.1, 0.02, 0.014, 0.004, k.roof === C.dark ? C.soft : C.grey); for (const x of [-0.055, 0.055]) { slab(g, by(m, x, 0.012, 0.0165), 0.042, 0.03, 0.007, 0.003, 0.001, C.lit); pad(g, by(m, x, -0.028, 0.015), 0.022, 0.011, 0.005, 0.002, C.hard, 1); } pad(g, by(m, 0, -0.012, 0.015), 0.034, 0.05, 0.007, 0.003, C.hard, 1); say(g, by(m, 0, -0.012, 0.0186), 'SOS', 0, 0.009, 0.006, C.mark, 0.0002);
  }
  if (low < 5 || k.shade !== undefined) { // the mirror shows what is behind the rear window
    const y = H - 0.085, p: V3 = [0, y, pane(y) + 0.13], e = v3.norm(v3.sub(s.eye, p)), n = [e[0], e[1] - 0.02, e[2] + 1], yaw = Math.atan2(n[0]!, n[2]!), pitch = -Math.atan2(n[1]!, Math.hypot(n[0]!, n[2]!)), m = at(...p, pitch, yaw); slab(g, m, 0.252, 0.07, 0.024, 0.024, 0.0035, C.gloss, C.glass); pad(g, by(m, 0, 0, -0.02), 0.21, 0.05, 0.024, 0.011, C.hard); g.use(C.soft).tube([[0, y + 0.02, p[2] - 0.03], [0, H - 0.01, pane(H - 0.02) + 0.05]], 0.011, 8); pad(g, at(0, H - 0.05, pane(H - 0.05) + 0.055, -0.5), 0.1, 0.05, 0.05, 0.014, C.hard);
  }
  seat(g, [-hx, hy, hz], 0.49, k.seats, true, 1); seat(g, [hx, hy, hz], 0.49, k.seats, false, -1); const deck = low < 5 ? low - 0.05 : 0;
  if (two) { const y = hy + s.c.more[1], w = (W - 0.1) * 0.78, x0 = W - 0.07 - w / 2, mid = 2 * (x0 - w / 2) + 0.02, r = { ...k.seats, sides: Math.min(0.018, k.seats.sides * 0.5), shell: false }; for (const x of [-x0, x0]) seat(g, [x, y, rowZ], w, r); pad(g, by(at(0, y, rowZ + 0.01), 0, 0.2, 0.225, 0.331), mid, 0.56, 0.1, 0.03, k.seats.main); pad(g, at(0, y - 0.19, rowZ - 0.17, 0.09), mid, 0.16, 0.58, 0.04, k.seats.main); }
  if (deck) { const z0 = two ? rowZ + 0.38 : hz + 0.42, z1 = back(low) + 0.04, w = hw(sill), f = two ? z0 + 0.02 : z0; g.use(two ? C.dark : k.floor); g.quad([-w, deck, z1], [w, deck, z1], [w, deck, z0], [-w, deck, z0]); g.quad([-w, deck, z1], [-w, low, z1 - 0.02], [w, low, z1 - 0.02], [w, deck, z1]); g.quad([w, floor, f], [-w, floor, f], [-w, deck, f], [w, deck, f]);
    if (!two) { g.tube([[-w, deck - 0.004, f + 0.004], [w, deck - 0.004, f + 0.004]], 0.016, 12, false); for (let x = -w + 0.05; x < w; x += 0.055) line(g, [[x, deck - 0.03, f], [x, floor + 0.05, f]], [0, 0, -1], 0.0028, C.gap, 0.001); stitch(g, Array.from({ length: 25 }, (_, i): V3 => [mix(-w, w, i / 24), deck, f + 0.036]), [0, 1, 0], k.door.thread); } }
  else { const w = W + 0.02, t = two ? hw(H) - 0.02 : w; g.use(k.wall ?? C.grey).quad([w, floor, zt], [-w, floor, zt], [-w, sill, zt], [w, sill, zt]); g.quad([w, sill, zt], [-w, sill, zt], [-t, H - 0.02, zt], [t, H - 0.02, zt]); }
  g.use(k.floor).quad([-W - 0.05, floor, zt], [W + 0.05, floor, zt], [W + 0.05, floor, s.zs - 0.1], [-W - 0.05, floor, s.zs - 0.1]); g.use(C.gap).quad([-W - 0.05, floor, s.zs - 0.08], [W + 0.05, floor, s.zs - 0.08], [W + 0.05, dy - 0.04, s.zs - 0.08], [-W - 0.05, dy - 0.04, s.zs - 0.08]);
  for (const x of [-hx, hx]) { const m = at(x, floor + 0.006, hz - 0.52, -Math.PI / 2); slab(g, m, 0.44, 0.46, 0.05, 0.004, 0.002, C.cloth); line(g, outline(0.425, 0.445, 0.045).map(([a, b]) => m4.point(m, [a, b, 0])), [0, 1, 0], 0.004, k.door.thread, 0.0008); } // mats
  { const m = at(-hx, floor, s.dz - 0.06); pad(g, by(m, 0.13, 0.09, 0, -0.5), 0.055, 0.16, 0.012, 0.006, C.satin); pad(g, by(m, -0.01, 0.14, 0.02, -0.35), 0.1, 0.06, 0.012, 0.006, C.satin); } // pedals
}
/** The steering column: a box around it, stalks at `sticks` (-1 left, 1 right), and the matrix of the wheel at rest. */
export function column(g: Geo, s: Shell, material: number, sticks: readonly number[], reach = 0.15): number[] { const h = hubOf(s.c), m = at(...h.at, RAKE - Math.PI / 2); pad(g, by(m, 0, -0.006, -0.035 - reach / 2), 0.1, 0.092, reach, 0.028, material, 3); for (const x of sticks) { g.append(new Geo().use(C.soft).tube([[x * 0.04, 0.012, -0.055], [x * 0.09, 0.018, -0.052], [x * 0.125, 0.024, -0.048]], 0.0058, 10, false), m); pad(g, by(m, x * 0.148, 0.029, -0.046, 0, 0, x * 0.2), 0.056, 0.019, 0.015, 0.0065, C.soft); board(g, by(m, x * 0.15, 0.029, -0.0382, 0, 0, x * 0.2), -0.012, -0.0009, 0.012, 0.0009, C.mark, 0.0004); } return m; }

/** The rim of a steering wheel lying flat with its top towards -Z: `flat` cuts off its lower end, `thick` in metres, `mat` by the angle from 0 (right) over a quarter (towards the driver). */
export function rim(g: Geo, r: number, thick: number, flat: number, mat: (a: number) => number, top = 1, n = 72): V3[] {
  const path = Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / n) * 2 * Math.PI, z = Math.sin(a) * r, lo = r * flat, hi = -r * top; return [Math.cos(a) * r, 0, z > lo ? lo + (z - lo) * 0.12 : z < hi ? hi + (z - hi) * 0.12 : z]; }); let from = 0; for (let i = 1; i <= n; i++) if (i === n || mat((i + 0.5) / n) !== mat((from + 0.5) / n)) { g.use(mat((from + 0.5) / n)).tube(path.slice(from, i + 1), thick, 14, false); from = i; } return path;
}
/** Thread around the inner edge of a rim. */ export const sewn = (g: Geo, path: V3[], thick: number, material: number): void => { const p = path.map((q): V3 => v3.scale(q, 1 - (thick * 0.72) / v3.len(q))).map((q): V3 => [q[0], thick * 0.7, q[2]]); stitch(g, p, [0, 1, 0], material, 0.0022, 0.005, 0.0045); };
/** The part that turns with the front wheels. */ export function turning(f: (g: Geo) => void): Geo { const g = new Geo(); g.beginPart({ kind: 'steer', pivot: [0, 0, 0], radius: 1e6 }); f(g); g.endPart(); return g; }
/** The turned plane of a wheel as a board: u to the right, v towards the top, looking at the driver. */ export const flatOn = (y: number): number[] => at(0, y, 0, -Math.PI / 2); export const RIM = WHEEL.radius;
export { area, frame, grille };
