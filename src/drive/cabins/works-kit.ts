/**
 * What the cabins of working vehicles are put together from: hard plastics with crisp edges, instruments with figures, switches, doors, pillars, seats, wheels.
 * Two rules keep a cabin light: a box has 24 corners, whose normals make its bevel look round, and small lettering is only written where somebody can read it.
 */
import { Geo, m4, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { type Cabin, CABINS, WHEEL } from '../../models/vehicles/kit/cabins.ts';
import { text } from '../../models/vehicles/kit/parts.ts';
import type { VT } from '../../sim/types.ts';
import { at, board, C, DIAL, mix, REST, smooth, strip, SWEEP, hubOf, RAKE } from '../cockpit.ts';
import { CARS } from '../specs.ts';
import { type Ceiling, ceilingOf, type Glazed, greenhouse, headliner, type House, visor } from './greenhouse.ts';
import { OPENINGS } from './openings.ts';
import { measured, type Skin, skinOf } from './works-fit.ts';

export type M = number[];
export type P2 = readonly [number, number];
const mat = (name: string, color: V3, rough: number, more: object = {}): number => defineMaterial(`cockpit.works.${name}`, { color, rough, noSnow: true, ...more });
/** By day a light colour, at night a soft glow. (`Always` will not do: in what is indoors, as the name `cockpit.` says so that rain stays out, it is turned down to next to nothing at night.) */
const lamp = (name: string, color: V3, emissive: V3, emit: number): number => mat(name, color, 0.64, { emissive, emit, channel: Emit.Interior });
/** (Duller than 0.62 wherever it covers much of the picture: everything smoother sends rays of its own.) */
export const K = {
  ash: mat('ash', [0.27, 0.275, 0.285], 0.76), pale: mat('pale', [0.6, 0.61, 0.615], 0.74), white: mat('white', [0.84, 0.85, 0.85], 0.68), stone: mat('stone', [0.47, 0.45, 0.42], 0.8), putty: mat('putty', [0.42, 0.395, 0.34], 0.8), coal: mat('coal', [0.12, 0.122, 0.128], 0.74), rubber: mat('rubber', [0.1, 0.1, 0.104], 0.92),
  card: mat('card', [0.58, 0.43, 0.27], 0.92), paper: mat('paper', [0.87, 0.865, 0.83], 0.92), hide: mat('hide', [0.7, 0.53, 0.29], 0.92), orange: mat('orange', [0.9, 0.36, 0.05], 0.7), lime: mat('lime', [0.68, 0.8, 0.1], 0.88), band: mat('band', [0.74, 0.75, 0.76], 0.66), coat: mat('coat', [0.5, 0.4, 0.23], 0.96), blue: mat('blue', [0.15, 0.26, 0.42], 0.8), drape: mat('drape', [0.4, 0.41, 0.43], 0.98), flask: mat('flask', [0.1, 0.25, 0.19], 0.5), edge: mat('edge', [0.62, 0.76, 0.73], 0.4),
  /** pages on light screens, and what is urgent on them */ day: lamp('day', [0.8, 0.8, 0.75], [0.93, 0.92, 0.87], 0.3), lane: lamp('lane', [0.95, 0.74, 0.28], [1, 0.76, 0.3], 0.36),
  amber: lamp('amber', [0.98, 0.5, 0.08], [1, 0.5, 0.1], 0.42), red: lamp('red', [0.9, 0.09, 0.05], [1, 0.13, 0.07], 0.46), green: lamp('green', [0.16, 0.86, 0.3], [0.2, 1, 0.36], 0.36), lcd: lamp('lcd', [0.52, 0.62, 0.49], [0.62, 0.8, 0.55], 0.17), /** letters on switches: printed by day, lit from behind by night */ legend: lamp('legend', [0.86, 0.865, 0.87], [1, 0.88, 0.7], 0.4),
} as const;

// ------------------------------------------------------------------------------------------------ places
/** A place on something flat: u to the right, v upwards, w towards the one who looks; then tipped (positive: top towards the viewer) and turned. */
export const on = (m: M, u: number, v: number, w = 0, pitch = 0, yaw = 0): M => m4.mul(m, at(u, v, w, pitch, yaw));
/** A place on the inside of the left (-1) or right (1) side, looking across the cabin. */
export const flank = (side: number, x: number, y: number, z: number, pitch = 0): M => at(side * x, y, z, pitch, side < 0 ? Math.PI / 2 : -Math.PI / 2);
/** A place that lies flat; its v runs forward. */
export const plane = (c: Cabin): M => { const h = hubOf(c); return at(...h.at, RAKE - Math.PI / 2); }; /* (the one of the steering wheel) */
export const lying = (x: number, y: number, z: number, yaw = 0, pitch = 0): M => m4.mul(m4.translate(x, y, z), m4.mul(m4.rotY(yaw), m4.rotX(pitch - Math.PI / 2)));
/** Turned in its own plane. */ export const spun = (m: M, a: number): M => m4.mul(m, m4.rotZ(a));

/** The room itself, in the names of kit/cabins.ts, and functions for its slanting sides. */
export interface Hull { c: Cabin; hx: number; hy: number; hz: number; rear: number; W: number; sill: number; H: number; zs: number; dy: number; dz: number; zt: number; floor: number; /** half width of the dashboard */ X: number; eye: V3; /** pillar behind the front seats */ zB: number; hw(y: number): number; pane(y: number): number; roof(z: number): number; /** the body itself, as it was measured */ skin: Skin; /** frames, pillars and headliner; see `upper` */ kind: string; house?: House; over?: Ceiling }
export function hull(c: Cabin): Hull {
  const kind = Object.entries(CABINS).find(([, v]) => v === c)?.[0] ?? ''; if (!measured(kind)) throw new Error(`no measures of the body for ${kind || 'this cabin'}`);
  const [hx, hy, hz, rear] = c.hip, [W, nar, sill, H] = c.shell, [zs, slope, dy, dz] = c.screen, zt = c.tail[0], hw = (y: number): number => W - nar * Math.max(0, y - sill);
  return { kind, c, hx, hy, hz, rear, W, sill, H, zs, dy, dz, zt, floor: c.hall?.[2] ?? Math.max(0.12, hy - 0.34), X: hw(dy) + 0.035, eye: [-hx, Math.min(hy + 0.665, H - 0.07), hz + 0.02], zB: c.tail[2] > zt ? Math.min(hz + 0.33, zt - 0.05) : c.tail[2], hw, pane: (y) => zs + slope * (y - dy), skin: skinOf(kind), roof: (z) => H - (rear && c.more[0] < 5 ? 0.1 * smooth(hz + rear + 0.1, zt, z) : 0) };
}

// ------------------------------------------------------------------------------------------------ shapes
/** Corner c of a box (bits: x, y, z on the negative side) as it lies on its face across axis a. */
const spot = (c: number, a: number, h: readonly number[], e: number): V3 => [0, 1, 2].map((i) => (c >> i & 1 ? -1 : 1) * (h[i]! - (i === a ? 0 : e))) as V3;
/** The triangles of a box with bevels as corner * 3 + axis, and to which face each belongs (-1: an edge). Which way round they go is found out once: seen from outside, all of a box is convex. */
const BOX: readonly { t: readonly [number, number, number]; f: string }[] = (() => {
  const out: { t: [number, number, number]; f: string }[] = [], add = (f: string, ...q: number[]): void => { for (let i = 1; i + 1 < q.length; i++) { const t: [number, number, number] = [q[0]!, q[i]!, q[i + 1]!], [p, r, s] = t.map((k) => spot(Math.floor(k / 3), k % 3, [1, 1, 1], 0.3)) as [V3, V3, V3], x = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], y = [s[0] - p[0], s[1] - p[1], s[2] - p[2]]; const d = (x[1]! * y[2]! - x[2]! * y[1]!) * (p[0] + r[0] + s[0]) + (x[2]! * y[0]! - x[0]! * y[2]!) * (p[1] + r[1] + s[1]) + (x[0]! * y[1]! - x[1]! * y[0]!) * (p[2] + r[2] + s[2]); out.push({ t: d > 0 ? t : [t[0], t[2], t[1]], f }); } };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3, A = 1 << a, B = 1 << b, D = 1 << c; for (const o of [0, A]) add((o ? 'xyz' : 'XYZ')[a]!, ...[o, o | B, o | B | D, o | D].map((k) => k * 3 + a)); for (const o of [0, B, D, B | D]) add('', o * 3 + b, o * 3 + c, (o | A) * 3 + c, (o | A) * 3 + b); }
  for (let c = 0; c < 8; c++) add('', c * 3, c * 3 + 1, c * 3 + 2); return out;
})();
/** A box with soft edges. `skip`: letters of faces nobody sees (x X y Y z Z, lower case = negative side). */
export function soft(g: Geo, m: M, sx: number, sy: number, sz: number, b: number, material: number, skip = ''): void {
  const h = [sx / 2, sy / 2, sz / 2], e = Math.min(b, h[0]! * 0.96, h[1]! * 0.96, h[2]! * 0.96), N = [0, 1, 2].map((a) => [1, -1].map((s) => m4.normal(m, [a === 0 ? s : 0, a === 1 ? s : 0, a === 2 ? s : 0]))), base = g.use(material).vertexCount;
  for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) { const p = spot(c, a, h, e); g.v(m4.point(m, p), N[a]![c >> a & 1]!, p[(a + 1) % 3], p[(a + 2) % 3]); }
  for (const { t, f } of BOX) if (!f || !skip.includes(f)) g.tri(base + t[0], base + t[1], base + t[2]);
}
/** A round thing around the w axis of `m`; profile [radius, w] from its back to its front. A point given twice makes an edge. */
export function turned(g: Geo, m: M, profile: readonly P2[], segs: number, material: number): void {
  const n = profile.length, same = (a: P2, b: P2): boolean => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-6, base = g.use(material).vertexCount;
  const side = profile.map((p, i): P2 => { const a = i > 0 && !same(profile[i - 1]!, p) ? profile[i - 1]! : p, b = i < n - 1 && !same(profile[i + 1]!, p) ? profile[i + 1]! : p, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; });
  for (let j = 0; j <= segs; j++) { const a = (j / segs) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < n; i++) { const [r, w] = profile[i]!, [q, t] = side[i]!; g.v(m4.point(m, [c * r, s * r, w]), m4.normal(m, [c * q, s * q, t]), a * r, w); } }
  for (let j = 0; j < segs; j++) for (let i = 0; i < n - 1; i++) { if (same(profile[i]!, profile[i + 1]!)) continue; const a = base + j * n + i, b = a + n; g.tri(a, b, b + 1).tri(a, b + 1, a + 1); }
}
/** A cylinder with a chamfer, standing on `m` and `h` high towards the viewer. */
export const peg = (g: Geo, m: M, r: number, h: number, material: number, segs = 16, r1 = r): void => { const e = Math.min(r1, h) * 0.18; turned(g, m, [[r, 0], [r1, h - e], [r1 - e, h], [r1 - e, h], [0, h]], segs, material); };
export const ring = (g: Geo, m: M, r: number, w: number, h: number, material: number, segs = 28): void => turned(g, m, [[r + w, 0], [r + w, h * 0.7], [r + w * 0.7, h], [r + w * 0.25, h], [r, h * 0.6], [r, 0]], segs, material);
/** A tube through points given on `m`. */ export const pipe = (g: Geo, m: M | null, path: readonly V3[], r: number | ((t: number) => number), material: number, segs = 8): void => { g.use(material).tube(path.map((p): V3 => (m ? m4.point(m, p) : [...p])), r, segs); };
/** Points on a round bend through all of `path`. */
export function bend(path: readonly V3[], per = 6): V3[] {
  const out: V3[] = [], n = path.length; for (let i = 0; i < n - 1; i++) { const a = path[Math.max(0, i - 1)]!, b = path[i]!, c = path[i + 1]!, d = path[Math.min(n - 1, i + 2)]!; for (let k = 0; k < per; k++) { const t = k / per, f = (j: 0 | 1 | 2): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([f(0), f(1), f(2)]); } } out.push([...path[n - 1]!]); return out;
}
/** The coiled cord of a microphone or a handset along a bend. */
export function coil(g: Geo, path: readonly V3[], r: number, wire: number, turns: number, material: number): void {
  const line = bend(path, 10), n = turns * 7, out: V3[] = []; let s: V3 = [1, 0, 0];
  for (let i = 0; i <= n; i++) { const f = (i / n) * (line.length - 1), k = Math.min(line.length - 2, Math.floor(f)), a = line[k]!, b = line[k + 1]!, t = f - k, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d: V3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], q = s[0] * d[0] + s[1] * d[1] + s[2] * d[2]; s = [s[0] - d[0] * q, s[1] - d[1] * q, s[2] - d[2] * q]; const w = Math.hypot(...s) || 1; s = [s[0] / w, s[1] / w, s[2] / w];
    const u: V3 = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], A = (i / 7) * 2 * Math.PI, R = r * smooth(0, 0.04, i / n) * smooth(1, 0.96, i / n), c = Math.cos(A) * R, e = Math.sin(A) * R; out.push([mix(a[0], b[0], t) + s[0] * c + u[0] * e, mix(a[1], b[1], t) + s[1] * c + u[1] * e, mix(a[2], b[2], t) + s[2] * c + u[2] * e]); }
  g.use(material).tube(out, wire, 4, false);
}
/** Words or figures on a flat thing. */
export function label(g: Geo, m: M, s: string, u: number, v: number, high: number, material: number, lift = 0.0008, stroke = 0.15): void {
  const line = (t: string, x: number): void => text(g, t, m4.point(m, [x, v, lift]), [m[0]!, m[1]!, m[2]!], [m[4]!, m[5]!, m[6]!], high, stroke), runs = s.split(/([.:/+-])/).filter((t) => t), sign = (t: string): boolean => /^[.:/+-]$/.test(t), wide = (t: string): number => (sign(t) ? (t === '.' || t === ':' ? 0.34 : 0.72) : t.length * 0.82 - 0.36 * (t.split('I').length - 1)) * high; g.use(material); if (runs.length < 2) { line(s, u); return; }
  // (the lettering of the vehicles knows no signs: here they are, each narrower than a letter)
  let x = u - runs.reduce((w, t) => w + wide(t), -0.22 * high) / 2; const d = (stroke * high) / 2, dot = (y: number): void => board(g, m, x + 0.06 * high - d, v + y * high - d, x + 0.06 * high + d, v + y * high + d, material, lift);
  for (const t of runs) { if (t === '.') dot(-0.42); else if (t === ':') { dot(-0.22); dot(0.22); } else if (t === '/') strip(g, m, x, v - high * 0.45, x + high * 0.45, v + high * 0.45, d * 2, material, lift); else if (t === '+' || t === '-') { board(g, m, x, v - d, x + high * 0.5, v + d, material, lift); if (t === '+') board(g, m, x + high * 0.25 - d, v - high * 0.25, x + high * 0.25 + d, v + high * 0.25, material, lift); } else line(t, x + (wide(t) - 0.22 * high) / 2); x += wide(t); }
}
/** Lines of print that nobody reads: so many, each of another length. */
export const print = (g: Geo, m: M, u0: number, v1: number, w: number, step: number, lines: number, thick: number, material: number, lift = 0.0008): void => { for (let i = 0; i < lines; i++) { const l = w * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.4 + u0 * 31))); board(g, m, u0, v1 - i * step - thick, u0 + l, v1 - i * step, material, lift); } };

// ------------------------------------------------------------------------------------------------ dashboard
/** One strip of a dashboard: its colour and its section [y, z] from the edge of the dashboard, from below to the windscreen. Between two strips there is an edge. */
export interface Strip { m: number; p: readonly P2[] }
/** A dashboard from door to door. `out`: how far it comes towards the driver at x and y, `up`: how much higher it is. */
export function dash(g: Geo, h: Hull, strips: readonly Strip[], o: { cols?: readonly number[]; out?: (x: number, y: number) => number; up?: (x: number, z: number) => number; round?: number } = {}): void {
  const X = h.X, xs = o.cols ?? Array.from({ length: 25 }, (_, i) => mix(-1, 1, i / 24)), deep = h.dz - h.zs;
  for (const s of strips) g.use(s.m).loft(s.p.map(([y, z]) => xs.map((q): V3 => { const x = q * X, e = Math.abs(q), door = z < -deep + 0.03 ? 0.05 * e ** 3 : (o.round ?? 0.05) * e ** 4 * smooth(-0.45, -0.1, z); return [x, h.dy + y + (o.up?.(x, z) ?? 0), h.dz + z + door + (o.out?.(x, y) ?? 0)]; })));
}
export interface Hood { x: number; /** its foot */ y: number; /** its rim, towards the driver */ z: number; half: number; high: number; /** how square its corners are: 0.2 a box, 1 round */ square: number; /** how far it runs forward, and how much it falls on the way */ long: number; drop?: number; /** how deep the instruments lie in it */ deep?: number; m: number; face?: number; lip?: number }
/** The hood over the instruments, with the dark face behind them. */
export function hood(g: Geo, o: Hood): void {
  const n = 22, { x, y, z } = o, lip = o.lip ?? 0.012, deep = o.deep ?? 0.07, drop = o.drop ?? 0.05, arch = (d: number, r: number, k: number): V3[] => Array.from({ length: n + 1 }, (_, i): V3 => { const a = Math.PI * (1 - i / n), c = Math.cos(a); return [x + (o.half + r) * Math.sign(c) * Math.pow(Math.abs(c), o.square), y - 0.001 * (1 - k) + (o.high + r - drop * (1 - k)) * Math.pow(Math.sin(a), o.square), z - d]; });
  g.use(o.m).loft([arch(0.004, 0.002, 1), arch(0.03, 0.006, 1), arch(o.long * 0.5, 0.004, 0.7), arch(o.long, -0.01, 0)]); g.loft([arch(0.004, -lip, 1), arch(0, -lip * 0.6, 1), arch(0, -lip * 0.2, 1), arch(0.004, 0.002, 1)]); g.use(C.gap).loft([arch(deep, -lip, 1), arch(0.004, -lip, 1)]);
  const rim = arch(deep - 0.001, -lip, 1); g.use(o.face ?? C.face); for (let i = 0; i < n; i++) g.face3([x, y, z - deep + 0.001], rim[i + 1]!, rim[i]!);
}
export const instrument = (p: V3): M => at(p[0], p[1], p[2], DIAL - Math.PI / 2);
/** Highest speed on the dial of a vehicle, as driving.ts has it, and at how many revolutions its needle is at the end. */
export const speedScale = (type: (typeof VT)[keyof typeof VT]): number => Math.ceil((CARS[type]!.top * 1.08) / 40) * 40, revScale = (type: (typeof VT)[keyof typeof VT]): { top: number; red: number } => ({ top: CARS[type]!.red * 1.18, red: CARS[type]!.red });
export interface Gauge { /** value at the end of the needle's way */ top: number; /** a figure at every so many, and so many marks between two */ step: number; between?: number; /** from here on red */ red?: number; /** red up to here: pressure that is too low */ low?: number; name?: string; per?: number; /** a needle that stands still, 0..1 */ hand?: number; face?: number; ring?: number; ink?: number; /** how high the figures are, 0 = only marks */ figures?: number; /** a figure only at every so many of the large marks */ each?: number }
/** A round instrument with figures. Without `hand` its needle comes from interior.ts. */
export function gauge(g: Geo, p: V3 | M, r: number, o: Gauge): void {
  const m = p.length === 3 ? instrument(p as V3) : (p as M), ink = o.ink ?? K.legend, small = r < 0.04, high = o.figures || r * (small ? 0.24 : 0.135), way = (t: number): number => Math.PI / 2 + REST - SWEEP * t, spoke = (t: number, r0: number, w: number, k: number): void => { const a = way(t); strip(g, m, Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, w, k, 0.0008); };
  turned(g, m, [[r * 1.06, 0], [0, 0]], small ? 20 : 32, o.face ?? C.face); ring(g, on(m, 0, 0, -0.002), r * 1.04, r * 0.09 + 0.001, 0.007 + r * 0.05, o.ring ?? C.alloy, small ? 20 : 36);
  const n = Math.floor(o.top / o.step + 1e-6), k = o.between ?? 1; for (let i = 0; i <= n; i++) { const v = i * o.step, t = v / o.top, hot = (o.red !== undefined && v >= o.red - 1e-6) || (o.low !== undefined && v <= o.low + 1e-6); spoke(t, r * 0.8, r * 0.032, hot ? K.red : ink); if (o.figures !== 0 && i % (o.each ?? 1) === 0) { const a = way(t); label(g, m, String(Math.round(v / (o.per ?? 1))), Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.64, high, ink); } for (let j = 1; j < k && i < n; j++) { const w = v + (j / k) * o.step; spoke(w / o.top, r * 0.88, r * 0.015, o.red !== undefined && w > o.red ? K.red : ink); } }
  if (o.name) label(g, m, o.name, 0, -r * 0.5, high * 0.8, ink); if (o.hand !== undefined) { const a = way(o.hand); strip(g, m, -Math.cos(a) * r * 0.16, -Math.sin(a) * r * 0.16, Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74, r * 0.055, C.needle, 0.003); peg(g, m, r * 0.15, 0.004, C.soft, 10); }
}

// ------------------------------------------------------------------------------------------------ switches
/** A knob one can turn with gloves on: ribbed, with a mark. */
export function knob(g: Geo, m: M, r: number, h: number, material: number, turn = 0.6, ribs = 14, mark = K.legend as number): void { turned(g, m, [[r * 1.22, 0], [r * 1.22, h * 0.12], [r * 1.05, h * 0.2]], 20, C.gap); peg(g, m, r, h, material, 20, r * 0.92); for (let i = 0; i < ribs; i++) { const a = (i / ribs) * 2 * Math.PI; soft(g, spun(on(m, Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, h * 0.52), a), r * 0.12, r * 0.2, h * 0.76, 0.0012, material, 'z'); } const a = Math.PI / 2 - turn; strip(g, m, Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * 0.13, mark, h + 0.0006); }
/** A heavy rocker switch in its frame; `down`: pressed below, `lit`: colour of its little window. */
export function rocker(g: Geo, m: M, w: number, h: number, material: number, lit: number | null = null, down = false): void {
  soft(g, on(m, 0, 0, 0.0015), w + 0.005, h + 0.005, 0.005, 0.0015, C.gap, 'z'); const d = Math.min(w, h) * 0.22, a = down ? d : d * 0.35, b = down ? d * 0.35 : d, x = w / 2, y = h / 2, P = (u: number, v: number, z: number): V3 => m4.point(m, [u, v, 0.003 + z]), mid = d * 0.55; g.use(material); // two faces that meet in the middle, and its flanks
  g.quad(P(-x, 0, mid), P(x, 0, mid), P(x, y, a), P(-x, y, a)).quad(P(-x, -y, b), P(x, -y, b), P(x, 0, mid), P(-x, 0, mid)).quad(P(-x, y, a), P(x, y, a), P(x, y, 0), P(-x, y, 0)).quad(P(-x, -y, 0), P(x, -y, 0), P(x, -y, b), P(-x, -y, b));
  for (const s of [-1, 1]) { const q = [P(s * x, -y, 0), P(s * x, y, 0), P(s * x, y, a), P(s * x, 0, mid), P(s * x, -y, b)]; for (let i = 1; i < 4; i++) if (s > 0) g.face3(q[0]!, q[i]!, q[i + 1]!); else g.face3(q[0]!, q[i + 1]!, q[i]!); }
  if (lit !== null) { const v = y * 0.55, z = mix(mid, a, 0.55) + 0.0008, tip = Math.atan2(a - mid, y); board(g, on(m, 0, v, 0.003 + z, -tip), -w * 0.26, -h * 0.07, w * 0.26, h * 0.07, lit); }
}
/** A row of them, from the left. */
export const rockers = (g: Geo, m: M, n: number, w: number, h: number, gap: number, material: number, lit: readonly (number | null)[], down: readonly number[] = []): void => { for (let i = 0; i < n; i++) rocker(g, on(m, (i - (n - 1) / 2) * (w + gap), 0), w, h, material, lit[i % lit.length] ?? null, down.includes(i)); };
/** Flat keys in rows. */
export const keys = (g: Geo, m: M, cols: number, rows: number, du: number, dv: number, w: number, h: number, material: number, mark: number | null = K.legend, deep = 0.006): void => { for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const q = on(m, (i - (cols - 1) / 2) * du, ((rows - 1) / 2 - j) * dv, deep / 2); soft(g, q, w, h, deep, Math.min(w, h) * 0.18, material, 'z'); if (mark !== null) board(g, q, -w * 0.28, -h * 0.1, w * 0.28 * Math.abs(Math.sin(i * 1.7 + j * 2.3 + 0.6)), h * 0.1, mark, deep / 2 + 0.0006); } };
/** A round push button in a ring, lit or not. */
export const push = (g: Geo, m: M, r: number, material: number, collar: number = C.alloy): void => { ring(g, m, r * 1.08, r * 0.26, r * 0.5, collar, 16); turned(g, m, [[r, 0], [r, r * 0.5], [r * 0.8, r * 0.75], [0, r * 0.85]], 14, material); };
export const bolt = (g: Geo, m: M, r = 0.006, material: number = C.satin): void => { turned(g, m, [[r * 1.35, 0], [r * 1.3, r * 0.3], [r * 1.05, r * 0.36], [r * 0.95, r * 0.95], [r * 0.95, r * 0.95], [r * 0.5, r * 0.95]], 6, material); board(g, m, -r * 0.55, -r * 0.55, r * 0.55, r * 0.55, C.gap, r * 0.7); };
/** Vanes in a frame, in a square or a round opening. */
export function louvre(g: Geo, m: M, w: number, h: number, n: number, frame: number, vane = C.hard as number, up = 0.35): void { board(g, m, -w / 2, -h / 2, w / 2, h / 2, C.gap, 0.001); for (let i = 0; i < n; i++) soft(g, on(m, 0, mix(-h / 2, h / 2, (i + 0.5) / n), 0.0035, up), w, 0.0035, 0.012, 0.001, vane, 'xXz'); for (const s of [-1, 1]) { soft(g, on(m, 0, (s * (h + 0.007)) / 2, 0.005), w + 0.016, 0.009, 0.016, 0.003, frame, 'z'); soft(g, on(m, (s * (w + 0.007)) / 2, 0, 0.005), 0.009, h, 0.016, 0.003, frame, 'z'); } soft(g, on(m, w * 0.18, 0, 0.016), 0.012, 0.016, 0.01, 0.002, frame, 'z'); }
export function eyeball(g: Geo, m: M, r: number, frame: number, vane = C.hard as number, turn = 0.3): void { ring(g, m, r, r * 0.2, 0.014, frame, 28); turned(g, m, [[r, 0.002], [0, 0.0]], 24, C.gap); const q = spun(m, turn); for (let i = -2; i <= 2; i++) { const v = (i * r) / 2.9, l = Math.sqrt(r * r - v * v); soft(g, on(q, 0, v, 0.003, 0.4), l * 1.94, 0.003, 0.009, 0.001, vane, 'xXz'); } peg(g, on(q, 0, 0, 0.004), r * 0.2, 0.012, frame, 12); }
/** Holes of a loudspeaker: rings of short slots. */
export function speaker(g: Geo, m: M, r: number, frame: number): void { ring(g, m, r, r * 0.07, 0.006, frame, 28); turned(g, m, [[r, 0.001], [0, 0.003]], 24, C.soft); for (let i = 0; i < 9; i++) { const v = mix(-0.84, 0.84, i / 8) * r, l = Math.sqrt(r * r - v * v) * 0.92; board(g, m, -l, v - r * 0.035, l, v + r * 0.035, C.gap, 0.0042); } }

// ------------------------------------------------------------------------------------------------ screens
/** A housing with a dark glass in it; what it shows goes on `m`, whose middle is that of the glass. */
export const display = (g: Geo, m: M, w: number, h: number, rim = 0.012, deep = 0.024, material: number = C.soft, glass: number = C.face): void => { soft(g, on(m, 0, 0, -deep / 2 - 0.0012), w + rim * 2, h + rim * 2, deep, Math.min(rim * 0.6, deep * 0.4), material); board(g, m, -w / 2, -h / 2, w / 2, h / 2, glass, 0.0002); };
// ------------------------------------------------------------------------------------------------ around the driver
/** Doors: section from the floor to the sill as [height, how far inwards, material from here up]. The rest for the arm grows out of the panel behind the dashboard. */
export function door(g: Geo, h: Hull, side: number, z1: number, o: { low: number; rest: number; band: number; top: number; arm?: number; deep?: number }): { arm: number; m(y: number, z: number, x?: number): M } {
  const z0 = h.pane(h.dy) - 0.06, arm = o.arm ?? Math.min(h.hy + 0.2, h.sill - 0.12), n = 10, d = o.deep ?? 0.125, P: readonly (readonly [number, number])[][] = [[[h.floor, -0.03], [h.floor + 0.1, -0.05], [arm - 0.12, -0.04]], [[arm - 0.12, -0.04], [arm - 0.05, -0.055], [arm - 0.035, -d + 0.01]], [[arm - 0.035, -d + 0.01], [arm + 0.004, -d], [arm + 0.012, -d + 0.02], [arm + 0.016, -0.05]], [[arm + 0.016, -0.05], [arm + 0.05, -0.046], [arm + 0.055, -0.046]], [[arm + 0.055, -0.046], [h.sill - 0.04, -0.045], [h.sill - 0.008, -0.035], [h.sill, -0.012], [h.sill + 0.004, 0.06]]], k = [o.low, o.low, o.rest, o.band, o.top];
  P.forEach((part, q) => g.use(k[q]!).loft(part.map(([y, x]) => Array.from({ length: n + 1 }, (_, i): V3 => { const t = side < 0 ? 1 - i / n : i / n, z = mix(z0, z1, t); return [side * (h.hw(y) + (x < -0.06 ? mix(-0.045, x, smooth(h.dz - 0.02, h.dz + 0.12, z)) : x)), y, z]; }))));
  return { arm, m: (y, z, x = 0) => flank(side, h.hw(y) - 0.05 - x, y, z) };
}
/** Frames of the windows, pillars and headliner, in one piece as the body has them. Materials: pillars and frames, below the windows, headliner. Everything that hangs there comes after it. */
export function upper(g: Geo, h: Hull, post: number, door: number, roof: number): void { if (!(h.kind in OPENINGS)) throw new Error(`no windows measured for ${h.kind}`); const kind = h.kind as Glazed; h.house = greenhouse(g, kind, { post, seal: C.gap, door, dash: C.gap }); h.over = ceilingOf(kind, h.H); headliner(g, h.over, roof); }
/** The pillar beside the windscreen, from the dashboard (0) to the roof (1), a little inside of its trim, for what is screwed to it. */
export const pillar = (h: Hull, side: number) => (t: number): V3 => { const p = h.house!.front(mix(h.dy - 0.03, h.H - 0.04, t)); return [side * (p[0] + 0.012), p[1], p[2] - 0.012]; };
/** What stands between two doors below the windows, up to the trim around them. */
export function post(g: Geo, h: Hull, side: number, z: number, w: number, y0: number, material: number, inset = 0): void { const R: readonly P2[] = [[0.02, -w / 2], [-0.03, -w * 0.42], [-0.045, -w * 0.25], [-0.045, w * 0.25], [-0.03, w * 0.42], [0.02, w / 2]]; g.use(material).loft([[y0, 0], [h.sill - 0.03, 0], [h.sill + 0.03, 0.02]].map(([y, out]) => { const e = Math.min(h.hw(y!), h.skin.side(y!, z) - 0.035) - inset + out!; return R.map(([x, q]): V3 => [side * (e + x), y!, z + q]); }), { closed: true, flip: side > 0 }); }
/** Sun visors, folded up; `slip` puts a parking slip under a strap. */
export function visors(g: Geo, h: Hull, material: number, slip = false, w = 0.36, d = 0.17, from = -9): void {
  for (const s of [-1, 1]) { const v = visor(g, h.over!, s * h.hx, w, d, material, C.hard, from); if (s < 0) { v.patch(-w * 0.42, d * 0.5 - 0.006, w * 0.38, d * 0.5 + 0.006, C.hard); if (slip) v.patch(0.03, 0.028, 0.105, d - 0.02, K.paper, 0.0016); } }
}
export function lampUnit(g: Geo, m: M, w: number, d: number, material: number): void { soft(g, m, w, d, 0.024, 0.008, material); for (const s of [-1, 1]) { board(g, m, s * w * 0.27 - w * 0.13, -d * 0.3, s * w * 0.27 + w * 0.13, d * 0.3, K.white, 0.0128); soft(g, on(m, s * w * 0.06, 0, 0.013), 0.014, 0.022, 0.006, 0.002, C.hard); } }
/** The mirror under the roof, turned so that the driver sees what is behind the rear window. */
export function mirror(g: Geo, h: Hull, w: number, high: number, x = 0): void { const roof = Math.min(h.H, h.skin.top(0, h.pane(h.H - 0.05) + 0.13)), y = roof - 0.05 - high / 2, p: V3 = [x, y, h.pane(y) + 0.13], e = [h.eye[0] - p[0], h.eye[1] - y, h.eye[2] - p[2]], l = Math.hypot(e[0]!, e[1]!, e[2]!), n = [e[0]! / l, e[1]! / l - 0.02, e[2]! / l + 1], m = at(...p, -Math.atan2(n[1]!, Math.hypot(n[0]!, n[2]!)), Math.atan2(n[0]!, n[2]!)); soft(g, on(m, 0, 0, -0.014), w, high, 0.028, 0.011, C.soft); board(g, m, -w / 2 + 0.009, -high / 2 + 0.009, w / 2 - 0.009, high / 2 - 0.009, C.glass, 0.0012); soft(g, on(m, 0, -high / 2 - 0.004, -0.012), 0.03, 0.012, 0.014, 0.004, C.hard); pipe(g, null, [[x, y + 0.01, p[2] - 0.03], [x, roof - 0.01, h.pane(roof - 0.02) + 0.05]], 0.011, C.soft); }
/** A large flat piece from corner to corner, in tiles: so that its edge can follow the body where that is bent. */
export function tiled(g: Geo, material: number, a: V3, b: V3, c: V3, d: V3, nu = 12, nv = 1): void { const p = (u: number, v: number): V3 => [0, 1, 2].map((i) => mix(mix(a[i]!, b[i]!, u), mix(d[i]!, c[i]!, u), v)) as V3; g.use(material).loft(Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i) => p(i / nu, j / nv)))); }
/** Floor, the wall in front of the feet and pedals. `mat`: ribs of a rubber floor. */
export function footwell(g: Geo, h: Hull, z1: number, floor: number, ribs: boolean, hang = true): void {
  const W = h.W + 0.05, z0 = h.zs - 0.09; tiled(g, floor, [-W, h.floor, z1], [W, h.floor, z1], [W, h.floor, z0], [-W, h.floor, z0], 14, 8); tiled(g, C.gap, [-W, h.floor, z0 + 0.02], [W, h.floor, z0 + 0.02], [W, h.dy - 0.04, z0 + 0.02], [-W, h.dy - 0.04, z0 + 0.02], 14);
  if (ribs) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) soft(g, at(s * h.hx + (i - 4) * 0.045, h.floor + 0.004, h.hz - 0.42), 0.022, 0.01, 0.5, 0.004, C.soft, 'yzZ'); const zp = h.hz - 0.72, y = h.floor + 0.17;
  for (const [x, w, hi] of [[0.13, 0.055, 0.13], [-0.02, 0.095, 0.07]] as const) { const m = at(-h.hx + x, y, zp, -0.6); soft(g, m, w, hi, 0.016, 0.005, C.soft); for (let i = 0; i < 4; i++) soft(g, on(m, 0, (i - 1.5) * hi * 0.22, 0.009), w * 0.8, hi * 0.07, 0.004, 0.0015, C.hard, 'z'); if (hang) pipe(g, m, [[0, 0, -0.01], [0, 0.18, -0.09]], 0.008, C.hard, 6); }
}
/** The wall behind the last seat. */
export const wall = (g: Geo, h: Hull, z: number, material: number, x0 = -h.W - 0.02, x1 = h.W + 0.02, y0 = h.floor, y1 = h.H + 0.03): void => { const row = (y: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => [mix(x0, x1, i / 12), y, z]); g.use(material).loft([row(y1), row(y0)]); }; // (in pieces, so that its upper edge can follow a curved roof)

/** What closes a cabin with a rear window: the corners beside the glass, the wall below it, the shelf or the floor of the boot. */
export function rearEnd(g: Geo, h: Hull, low: number): void {
  const c = h.c, glass = c.more[0], back = (y: number): number => h.zt + c.tail[1] * (y - h.sill); const w = h.hw(h.sill), deck = glass - 0.05, z0 = h.hz + h.rear + 0.38, z1 = back(glass) + 0.04; g.use(low); if (z1 - z0 > 0.15) { g.quad([-w, deck, z1], [w, deck, z1], [w, deck, z0], [-w, deck, z0]); g.quad([w, h.floor, z0], [-w, h.floor, z0], [-w, deck, z0], [w, deck, z0]); g.quad([w, deck, z1], [-w, deck, z1], [-w, glass, z1 - 0.02], [w, glass, z1 - 0.02]); } else g.quad([w, h.floor, z1 - 0.02], [-w, h.floor, z1 - 0.02], [-w, glass, z1 - 0.02], [w, glass, z1 - 0.02]);
}

/** A wall with an opening in it, on the plane of `m`: [u0, v0, u1, v1] each. */
export function opening(g: Geo, m: M, [a, b, c, d]: readonly [number, number, number, number], [e, f, i, j]: readonly [number, number, number, number], material: number, lift = 0): void { board(g, m, a, b, c, f, material, lift); board(g, m, a, j, c, d, material, lift); board(g, m, a, f, e, j, material, lift); board(g, m, i, f, c, j, material, lift); }
/**
 * Draws a deep room into the little space there is behind the seats. The models of van and ambulance have walls and cartons of their own there, made to be seen from the back door only, and they would stand in front
 * of whatever lies further back. So every corner from number `first` on moves along its line to the driver's eye: what is `near` metres behind the eye stays, what is `far` comes to `last`. In between 1 / distance is
 * linear, which keeps flat things flat; from the driver's seat nothing changes, and nobody else sees it.
 */
export function drawnIn(g: Geo, first: number, eye: V3, near: number, far: number, last: number): void {
  const b = (1 / near - 1 / last) / (1 / near - 1 / far), a = 1 / near - b / near, p = g.pos; for (let i = first * 3; i < p.length; i += 3) { const d = p[i + 2]! - eye[2], k = 1 / (a * d + b); for (let j = 0; j < 3; j++) p[i + j] = eye[j]! + (p[i + j]! - eye[j]!) * k; }
}
/** A curtain that hangs in folds from a rail, seen from the front of the car. */
export function curtain(g: Geo, x0: number, x1: number, y0: number, y1: number, z: number, folds: number, material: number): void {
  const n = folds * 6, row = (y: number, k: number): V3[] => Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n, a = t * folds * 2 * Math.PI; return [mix(x0, x1, t) + 0.006 * Math.sin(a * 0.31 + y), y, z + (0.022 * Math.sin(a) + 0.008 * Math.sin(a * 0.43 + 1)) * k]; });
  g.use(material).loft([row(y1, 0.55), row(y1 - 0.04, 0.8), row(mix(y0, y1, 0.5), 1), row(y0, 1.25)]); pipe(g, null, [[x0 - 0.02, y1 + 0.012, z], [x1 + 0.02, y1 + 0.012, z]], 0.008, C.satin, 8); for (let i = 0; i < folds; i++) ring(g, m4.mul(at(mix(x0, x1, (i + 0.25) / folds), y1 + 0.01, z), m4.rotY(Math.PI / 2)), 0.01, 0.002, 0.003, C.hard, 8);
}
/** Bars around an opening. */
export function framed(g: Geo, m: M, [a, b, c, d]: readonly [number, number, number, number], w: number, deep: number, material: number): void { for (const v of [b, d]) soft(g, on(m, (a + c) / 2, v), c - a + w, w, deep, w * 0.3, material); for (const u of [a, c]) soft(g, on(m, u, (b + d) / 2), w, d - b - w, deep, w * 0.3, material); }
/** A space that is seen from inside: floor, sides, ceiling and its far end, open towards the driver. */
export function space(g: Geo, [x0, y0, z0]: V3, [x1, y1, z1]: V3, floor: number, side: number, top: number, end: number): void { g.use(floor).quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]); g.use(top).quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]); g.use(side).quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]).quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]); g.use(end).quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]); }

export interface Seat { w: number; /** height of the back; the driver's own ends below the eyes, or nobody could look back over it */ back: number; hide: number; panel: number; head?: boolean; lean?: number; /** a rest for the arm on this side */ arm?: -1 | 1 | 0 | 2; pleats?: number; /** depth of the cushion */ deep?: number; trim?: number; thick?: number }
/** A seat around the hips at `p`: cushion and back with raised edges, a panel in pleats between them, the headrest on two rods. */
export function seat(g: Geo, p: V3, o: Seat): void {
  const lean = o.lean ?? 0.3, deep = o.deep ?? 0.54, t = o.thick ?? 0.13, base = at(p[0], p[1] - 0.2, p[2] - 0.17, 0.09), m = m4.mul(m4.translate(p[0], p[1] - 0.1, p[2] + 0.125), m4.rotX(lean)), inner = o.w * 0.6, n = o.pleats ?? 4, edge = (o.w - inner) / 2;
  soft(g, base, o.w, t, deep, 0.045, o.hide); for (const s of [-1, 1]) soft(g, on(base, s * (inner / 2 + edge / 2), t / 2 + 0.004, 0), edge * 0.92, 0.05, deep * 0.94, 0.022, o.hide, 'y'); for (let i = 0; i < n; i++) soft(g, on(base, 0, t / 2 + 0.004, mix(-deep / 2, deep / 2, (i + 0.5) / n)), inner * 0.97, 0.03, (deep / n) * 0.95, 0.012, o.panel, 'y');
  soft(g, on(m, 0, o.back / 2, 0.06), o.w * 0.96, o.back, 0.1, 0.042, o.hide); for (const s of [-1, 1]) soft(g, on(m, s * (inner / 2 + edge / 2) * 0.96, o.back / 2 - 0.01, 0), edge * 0.88, o.back * 0.9, 0.05, 0.022, o.hide, 'Z'); const k = Math.max(2, Math.round(n * o.back * 1.7)); for (let i = 0; i < k; i++) soft(g, on(m, 0, mix(0.03, o.back - 0.05, (i + 0.5) / k), 0.004), inner * 0.95, ((o.back - 0.08) / k) * 0.95, 0.028, 0.011, o.panel, 'Z');
  if (o.trim !== undefined) for (const s of [-1, 1]) pipe(g, m, [[s * inner * 0.485, 0.04, -0.012], [s * inner * 0.485, o.back - 0.05, -0.012]], 0.003, o.trim, 5);
  if (o.head) { soft(g, on(m, 0, o.back + 0.125, 0.045, 0.08), 0.27, 0.17, 0.09, 0.034, o.hide); for (const s of [-1, 1]) pipe(g, m, [[s * 0.055, o.back - 0.02, 0.06], [s * 0.055, o.back + 0.06, 0.055]], 0.006, C.alloy, 6); }
  for (const s of [-1, 1]) if (o.arm === s || o.arm === 2) soft(g, at(p[0] + s * (o.w / 2 + 0.03), p[1] + 0.12, p[2] - 0.05, 0.06), 0.055, 0.05, 0.32, 0.018, o.hide);
  soft(g, at(p[0], p[1] - 0.31, p[2] - 0.17), o.w * 0.8, 0.1, deep * 0.86, 0.012, C.gap, 'yY');
}
/** Belt over the pillar beside a seat: guide, webbing, and the buckle at the hip. */
export function belt(g: Geo, h: Hull, side: number, z: number, y: number, red = true, inset = 0): void { const x = h.house!.at(y, z) - 0.02, low = Math.min(h.hw(h.sill), h.skin.side(h.sill, z) - 0.035) - 0.064 - inset, m = flank(side, x, y, z); soft(g, m, 0.05, 0.07, 0.022, 0.008, C.hard); const p = (dy: number, dz: number, dx: number, w: number): [V3, V3] => [[side * (x + 0.002 - dx), y + dy, z + dz - w], [side * (x + 0.002 - dx), y + dy, z + dz + w]], rows = [p(-0.02, 0, 0.004, 0.023), p(h.sill - y, 0.012, x - low, 0.023), p(h.sill - 0.18 - y, 0.02, x - low, 0.023)]; g.use(C.black).loft(side < 0 ? rows : rows.map(([a, b]) => [b, a]), { flip: true }); soft(g, at(side * (h.hx - 0.27), h.hy - 0.04, h.hz + 0.08, 0.2), 0.028, 0.11, 0.05, 0.008, C.soft); if (red) soft(g, at(side * (h.hx - 0.27), h.hy + 0.018, h.hz + 0.066, 0.2), 0.02, 0.012, 0.034, 0.003, C.red); }
/** A bar to pull oneself up by, with its two feet. */
export const grab = (g: Geo, a: V3, b: V3, off: V3, r: number, material: number, foot: number = C.soft): void => { const q = (p: V3, k: number): V3 => [p[0] + off[0] * k, p[1] + off[1] * k, p[2] + off[2] * k], lerp = (t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; pipe(g, null, [a, q(lerp(0.015), 0.6), q(lerp(0.06), 0.95), q(lerp(0.12), 1), q(lerp(0.88), 1), q(lerp(0.94), 0.95), q(lerp(0.985), 0.6), b], r, material, 10); for (const p of [a, b]) g.use(foot).ellipsoid(p, [r * 1.9, r * 1.9, r * 1.9], 10, 6); };

// ------------------------------------------------------------------------------------------------ steering wheel
export interface Rim { /** thickness of the rim */ thick: number; /** ways of the spokes, 0 = right, a quarter turn = towards the driver */ spokes: readonly number[]; wide: number; hub: number; /** a cushion instead of a round cap: width and height */ pad?: P2; flat?: number; keys?: boolean; collar?: number; rim?: number }
/** The steering wheel, lying flat, its top towards -Z, on the part that turns. The rim has a seam every quarter so that one sees it turn. */
export function rimOf(o: Rim): Geo {
  const g = new Geo(), r = WHEEL.radius, n = 60; g.beginPart({ kind: 'steer', pivot: [0, 0, 0], radius: 1e6 }); g.use(o.rim ?? C.rim).tube(Array.from({ length: n + 1 }, (_, i): V3 => [Math.cos((i / n) * 2 * Math.PI) * r, 0, Math.sin((i / n) * 2 * Math.PI) * r]), o.thick, 12, false);
  for (const a of o.spokes) { const c = Math.cos(a), s = Math.sin(a), rows = [[0.035, -0.02, 1.25], [0.075, -0.017, 1], [0.13, -0.007, 0.85], [r - 0.004, -0.001, 1.05]].map(([d, y, k]) => { const w = (o.wide / 2) * k!, t = 0.008, q = (e: number, v: number): V3 => [c * d! - s * e, y! + v, s * d! + c * e]; return [q(-w, 0), q(-w * 0.8, t), q(w * 0.8, t), q(w, 0), q(w * 0.8, -t), q(-w * 0.8, -t)]; }); g.use(C.soft).loft(rows, { closed: true }); }
  if (o.pad) { soft(g, at(0, -0.014, 0.006), o.pad[0], 0.05, o.pad[1], 0.02, C.soft); soft(g, at(0, 0.009, 0.006), o.pad[0] * 0.8, 0.008, o.pad[1] * 0.62, 0.004, C.hard, 'y'); } else { g.use(C.soft).cylinder([0, -0.05, 0], [0, -0.01, 0], o.hub, o.hub * 0.94, 24); g.use(C.hard).cylinder([0, -0.012, 0], [0, 0.002, 0], o.hub * 0.7, o.hub * 0.62, 24); if (o.collar !== undefined) g.use(o.collar).tube(Array.from({ length: 25 }, (_, i): V3 => [Math.cos((i / 24) * 2 * Math.PI) * o.hub * 0.8, -0.0095, Math.sin((i / 24) * 2 * Math.PI) * o.hub * 0.8]), 0.0022, 6, false); }
  if (o.keys) for (const s of [-1, 1]) { soft(g, at(s * (o.pad?.[0] ?? 0.12) * 0.72, -0.004, 0.0), 0.044, 0.016, 0.034, 0.005, C.hard, 'y'); for (let i = 0; i < 4; i++) soft(g, at(s * (o.pad?.[0] ?? 0.12) * 0.72 + (i % 2 ? 0.01 : -0.01), 0.005, i < 2 ? -0.008 : 0.008), 0.016, 0.005, 0.012, 0.002, C.gloss, 'y'); }
  g.endPart(); return g;
}
/** The column behind the wheel with its stalks; `shift`: a gear lever on it. `m` = the plane of the wheel. */
export function column(g: Geo, m: M, k: number, material: number, long: number, shift = false): void {
  soft(g, on(m, 0, -0.008, -0.045 * k - long / 2), 0.105, 0.1, long, 0.03, material); for (const s of [-1, 1]) { if (s > 0 && shift) continue; pipe(g, m, [[s * 0.045, 0.012, -0.06 * k], [s * 0.1, 0.02, -0.055 * k], [s * 0.168, 0.034, -0.05 * k]], (t) => mix(0.0065, 0.0105, t), C.soft); soft(g, on(m, s * 0.172, 0.0348, -0.0495 * k), 0.026, 0.022, 0.02, 0.006, C.hard); board(g, on(m, s * 0.172, 0.0348, -0.0495 * k), -0.007, -0.0015, 0.007, 0.0015, K.legend, 0.0106); }
  if (shift) { pipe(g, m, bend([[0.045, -0.004, -0.085 * k], [0.11, 0.002, -0.082 * k], [0.18, 0.02, -0.07 * k], [0.226, 0.042, -0.055 * k]]), (t) => mix(0.0088, 0.0068, t), C.soft, 10); const q = m4.mul(m4.translate(...m4.point(m, [0.244, 0.05, -0.05 * k])), at(0, 0, 0, 0.3, 0.6)); soft(g, q, 0.052, 0.032, 0.032, 0.012, C.soft); soft(g, on(q, 0.027, 0, 0), 0.008, 0.018, 0.018, 0.003, C.satin); }
}
