/**
 * What the everyday cars have in common around the dashboard, each in its own cut and cloth: doors, pillars, headliner, seats, console, carpets, mirror. The measures come from the numbers of
 * the cabin (models/vehicles/kit/cabins.ts), because the same seats and the same edge of the dashboard are seen through the glass from outside.
 */
import { type Geo, type M4, m4, v3, type V2, type V3 } from '../../core/geo.ts';
import type { Cabin } from '../../models/vehicles/kit/cabins.ts';
import { at, C, hubOf, mix, RAKE, smooth, strip } from '../cockpit.ts';
import { ceilingOf, cover, type Glazed, greenhouse, headliner, settle, visor } from './greenhouse.ts';
import { bead, brick, F, keys, ONE, pillow, plate, ring, rod, skin, stitches, tile, turned } from './family-parts.ts';

/** The numbers of a cabin with names, and the walls that follow from them. */
export interface Room3 {
  c: Cabin; hx: number; hy: number; hz: number; rear: number; W: number; sill: number; H: number; dy: number; dz: number; zt: number; zB: number; zC: number; low: number; floor: number; eye: V3;
  /** Depth of the top of the dashboard, half its width. */ wide: number; X: number;
  /** Half width at a height; z of windscreen and rear window at a height; height of the headliner at a z. */ hw(y: number): number; pane(y: number): number; back(y: number): number; roof(z: number): number;
}
export function measure(c: Cabin): Room3 {
  const [hx, hy, hz, rear] = c.hip, [W, nar, sill, H] = c.shell, [zs, slope, dy, dz] = c.screen, [zt, ts, zB, zC] = c.tail, top = c.back ?? H, hw = (y: number): number => W - nar * Math.max(0, y - sill);
  return { c, hx, hy, hz, rear, W, sill, H, dy, dz, zt, zB, zC, low: c.more[0], floor: Math.max(0.2, hy - 0.34), eye: [-hx, Math.min(hy + 0.665, H - 0.07), hz + 0.02], wide: Math.min(0.62, dz - zs), X: hw(dy) + 0.035, hw, pane: (y) => zs + slope * (y - dy), back: (y) => zt + ts * (y - sill), roof: (z) => mix(H, Math.min(H, top), smooth(hz + 0.15, hz + rear, z)) - 0.1 * smooth(hz + rear + 0.1, zt, z) };
}
/** Points from the left end of the dashboard to the right one, closer together at the ends, where it bends. */
export const across = (X: number, n = 34): number[] => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return X * (t * 0.72 + 0.28 * Math.sin((t * Math.PI) / 2)); });
/** A strip of the dashboard from x to x: `f` gives its section from below upwards and then forwards, as [height above its edge, z behind its edge]. The ends come round towards the doors. */
export function sheet(g: Geo, s: Room3, xs: readonly number[], material: number, f: (x: number) => readonly V2[]): void { const cut = xs.map((x) => { const t = Math.abs(x) / s.X; return f(x).map(([y, z]): V3 => { const far = z < -s.wide + 0.03; return [x, s.dy + y, s.dz + z + (far ? 0.05 * t * t * t : 0.05 * t * t * t * t * smooth(-0.35, -0.02, z) * smooth(-0.5, -0.3, y))]; }); }); skin(g, ONE, cut[0]!.map((_, j) => cut.map((r) => r[j]!)), material); }
/** The way a point (x, height, z) of the dashboard goes when its ends come round. */
export const bent = (s: Room3, x: number, y: number, z: number): V3 => { const t = Math.abs(x) / s.X; return [x, s.dy + y, s.dz + z + 0.05 * t * t * t * t]; };
/** From the far edge of the dashboard down to the foot of the windscreen. It falls steeply: where the body presses the ends of the dashboard down, a gentle slope would stand up behind them as a black sliver. */
export function under(g: Geo, s: Room3, xs: readonly number[]): void { sheet(g, s, xs, F.rubber, () => [[0.0, -s.wide + 0.02], [-0.1, -s.wide - 0.02], [-0.3, -s.wide - 0.38]]); sheet(g, s, across(s.X, 12), F.rubber, () => [[-0.52, -0.3], [-0.4, -0.2], [-0.2, -0.1]]); }

/** The gap around a lid in the lower part of the dashboard, whose section is `sec`; returns the place of its handle. */
export function lid(g: Geo, s: Room3, sec: readonly V2[], x0: number, x1: number, y0: number, y1: number, down = 0.026): M4 {
  const z = (y: number): number => { let i = 0; while (i < sec.length - 2 && sec[i + 1]![0] < y) i++; const a = sec[i]!, b = sec[i + 1]!; return mix(a[1], b[1], (y - a[0]) / (b[0] - a[0] || 1)); }, k = 0.0013, xs = Array.from({ length: 11 }, (_, i) => mix(x0, x1, i / 10)), ys = Array.from({ length: 9 }, (_, i) => mix(y0, y1, i / 8));
  for (const y of [y0, y1]) sheet(g, s, xs, C.gap, () => [[y - k, z(y - k) + 0.0012], [y + k, z(y + k) + 0.0012]]); for (const x of [x0, x1]) sheet(g, s, [x - k, x + k], C.gap, () => ys.map((y): V2 => [y, z(y) + 0.0012])); const y = y1 - down, p = bent(s, (x0 + x1) / 2, y, z(y)); return at(...p, Math.atan2(z(y1) - z(y0), y1 - y0));
}
/** The hood over the instruments: an arch around (x, y), open towards the driver. `p` 1 = round, 0.4 = almost a box. */
export function hood(g: Geo, x: number, y: number, z: number, o: { w: number; h: number; low: number; p: number; out: number; deep: number; mat: number; lip?: number; drop?: number; wall?: number }): void {
  const n = 26, t = o.wall ?? 0.011, arch = (zz: number, k: number, fall = 1): V3[] => Array.from({ length: n + 1 }, (_, i): V3 => { const a = Math.PI * (1 - i / n), c = Math.cos(a), e = Math.pow(Math.sin(a), o.p); return [x + (o.w + k) * Math.sign(c) * Math.pow(Math.abs(c), o.p), y - o.low + (o.h + o.low + k) * e * fall, zz]; });
  const lip = (i: number, a: number): V3[] => arch(z + o.out + a, i).map(([u, v, w]): V3 => [u, v, w - (o.drop ?? 0.02) * Math.max(0, 1 - (v - y + o.low) / (o.h + o.low))]); // the hood reaches out further at its top than at its sides
  skin(g, ONE, [lip(-0.003, 0.003), lip(0, 0), arch(z + o.out * 0.3, 0), arch(z - o.deep * 0.4, 0.004, 0.99), arch(z - o.deep, 0, 0.6)], o.mat); skin(g, ONE, [lip(-t, 0.001), lip(-t * 0.7, 0.004), lip(-0.003, 0.003)], o.lip ?? o.mat); skin(g, ONE, [arch(z - 0.018, -t), lip(-t, 0.001)], C.gap);
  { const rim = arch(z - 0.006, -t * 0.5); g.use(C.face); const m = g.v([x, y - o.low, z - 0.006], [0, 0, 1]); const k = rim.map((q) => g.v(q, [0, 0, 1])); for (let i = 0; i < n; i++) g.tri(m, k[i + 1]!, k[i]!); }
}
/** A console along the middle of the car: [z, height, half width], from the back to the front; its edges are round. */
export function spine(g: Geo, floor: number, cuts: readonly [number, number, number][], material: number, round = 0.022): void { skin(g, ONE, cuts.map(([z, y, w]): V3[] => [[-w, floor, z], [-w, y - round, z], [-w + round * 0.3, y - round * 0.3, z], [-w + round, y, z], [w - round, y, z], [w - round * 0.3, y - round * 0.3, z], [w, y - round, z], [w, floor, z]]), material); }
/** Lying flat at (x, y, z), its top towards the front, tilted up towards the driver by `up`. */ export const flat = (x: number, y: number, z: number, up = 0): M4 => at(x, y, z, up - Math.PI / 2);

// ------------------------------------------------------------------------------------------------ doors
export interface Cut { top: number; insert: number; arm: number; low: number; /** A band across the door. */ band?: number; /** its lower and upper edge below the sill */ bandAt?: V2; roof: number; post: number; belt: number; carpet: number; /** So much further inside are the panels of the rear doors, if these open on the body. */ rear?: number; /** How far the armrest stands out, and whether it climbs towards the front. */ out?: number; climb?: number; thread?: number; grille?: number; metal?: number }
/** A place on a door: x runs forwards on the left and backwards on the right, z into the car. */
export const onDoor = (s: Room3, side: number, y: number, z: number, inset: number): M4 => at(side * (s.hw(y) - inset), y, z, 0, (-side * Math.PI) / 2);
export function doors(g: Geo, s: Room3, k: Cut): void {
  const arm = Math.min(s.hy + 0.2, s.sill - 0.12), out = k.out ?? 0.075, [b0, b1] = k.bandAt ?? [0.12, 0.085], from = s.pane(s.dy) + 0.17, to = Math.max(s.zC + 0.42, s.hz + s.rear + 0.3);
  for (const side of [-1, 1]) for (const [z0, z1, front] of [[from, s.zB - 0.045, true], [s.zB + 0.05, to, false]] as const) {
    const more = front ? 0 : (k.rear ?? 0), n = front ? 12 : 9, zs = Array.from({ length: n + 1 }, (_, i) => mix(z0, z1, side < 0 ? 1 - i / n : i / n)), /* below the sill the wheel arch begins behind the bench */ wall = (material: number, f: (z: number) => readonly V2[]): void => { const last = s.hz + s.rear + 0.28, cut = zs.map((z) => f(z).map(([y, d]): V3 => [side * (s.hw(y) - d - more), y, material === k.top || material === C.gap ? z : Math.min(z, last)])); skin(g, ONE, cut[0]!.map((_, j) => cut.map((r) => r[j]!)), material); };
    const a0 = front ? s.dz - 0.02 : z0 + 0.12, k1 = (z: number): number => smooth(a0, a0 + 0.12, z) * smooth(z1, z1 - 0.1, z), up = (z: number): number => arm + (k.climb ?? 0) * smooth(a0 + 0.36, a0 + 0.06, z) * k1(z), S = s.sill;
    wall(k.low, (z) => { const h = up(z); return [[s.floor, 0.028], [s.floor + 0.1, 0.034], [h - 0.12, 0.034], [h - 0.085, 0.034 + 0.02 * k1(z)]]; }); wall(k.arm, (z) => { const h = up(z), o = out * k1(z); return [[h - 0.085, 0.034 + 0.02 * k1(z)], [h - 0.05, 0.036 + o * 0.7], [h - 0.03, 0.036 + o], [h - 0.004, 0.037 + o], [h + 0.006, 0.034 + o * 0.9], [h + 0.009, 0.034 + o * 0.5], [h + 0.006, 0.022]]; });
    wall(k.insert, (z) => [[up(z) + 0.006, 0.026], [mix(up(z), S - b0, 0.35), 0.031], [mix(up(z), S - b0, 0.75), 0.031], [S - b0, 0.026]]); if (k.band !== undefined) wall(k.band, () => [[S - b0, 0.024], [S - b0, 0.036], [S - b0 + 0.004, 0.04], [S - b1 - 0.004, 0.04], [S - b1, 0.036], [S - b1, 0.024]]);
    wall(k.top, () => [[S - (k.band !== undefined ? b1 : b0), 0.03], [S - 0.06, 0.048], [S - 0.03, 0.052], [S - 0.01, 0.045], [S, 0.026], [S + 0.002, 0.008]]); wall(C.gap, () => [[S + 0.002, 0.008], [S - 0.012, 0.004], [S - 0.004, -0.06]]);
    // its ends, or one looks behind the panel from there
    for (const [z, way] of front ? [[z1, 1]] : [[z0, -1], [Math.min(z1, s.hz + s.rear + 0.28), 1]]) { const P = [[s.floor, 0.028], [arm, 0.036], [S - 0.12, 0.031], [S - 0.06, 0.048], [S - 0.03, 0.052], [S - 0.01, 0.045], [S, 0.026]] as const; for (let i = 0; i + 1 < P.length; i++) { const [a, d] = P[i]!, [b, e] = P[i + 1]!, A: V3 = [side * (s.hw(a) - d - more), a, z!], B: V3 = [side * (s.hw(b) - e - more), b, z!], wide = front ? 0.01 : 0.07, A1: V3 = [side * (s.hw(a) + wide), a, z!], B1: V3 = [side * (s.hw(b) + wide), b, z!]; g.use(C.gap); if (side * way! > 0) g.quad(A, A1, B1, B); else g.quad(A1, A, B, B1); } }
    if (!front) { const z = Math.min(z1, s.hz + s.rear + 0.28) - 0.01, y0 = S - 0.45, y1 = S - 0.04, x = (y: number): number => side * (s.hw(y) - 0.03 - more), q: [V3, V3, V3, V3] = [[x(y0), y0, z], [x(y0), y0, z + 0.26], [x(y1), y1, z + 0.26], [x(y1), y1, z]]; g.use(k.low); if (side > 0) g.quad(...q); else g.quad(q[1], q[0], q[3], q[2]); } // (and on beside the backrest of the bench)
    if (k.thread !== undefined) stitches(g, zs.filter((z) => z > a0).map((z): V3 => [side * (s.hw(S) - 0.0525 - more), S - 0.032, z]), [-side, 0, 0], k.thread, 0.006, 0.005, 0.0016);
    // seams of the glass, a loudspeaker, a pocket with something in it
    if (front) { const m = onDoor(s, side, arm - 0.27, s.dz + 0.22, 0.036), metal = k.metal ?? C.satin; turned(g, m, 0, 0, [[0.082, 0], [0.08, 0.006], [0.072, 0.007], [0.07, 0.003], [0, 0.007]], 28, k.grille ?? C.hard); for (let i = 1; i < 6; i++) turned(g, m, 0, 0, [[0.0115 * i + 0.0035, 0.0045], [0.0115 * i + 0.002, 0.0085], [0.0115 * i, 0.0045]], 24, C.gap);
      const h = m4.mul(onDoor(s, side, S - (b0 + 0.055), s.dz + 0.2, 0.034), m4.rotZ(side * 0.06)); plate(g, h, 0, 0, 0.13, 0.05, 0.02, C.gap, 0.001); ring(g, h, 0, 0, 0.13, 0.05, 0.02, bead(0.004, 0.005), k.arm); brick(g, m4.mul(h, m4.rotY(side * 0.12)), side * 0.004, 0.004, 0.012, 0.098, 0.019, 0.008, 0.0035, metal); }
    else { const h = onDoor(s, side, S - (b0 + 0.055), z0 + 0.15, 0.034 + more); plate(g, h, 0, 0, 0.12, 0.046, 0.02, C.gap, 0.001); brick(g, m4.mul(h, m4.rotY(side * 0.12)), 0, 0.004, 0.011, 0.09, 0.018, 0.008, 0.0035, k.metal ?? C.satin); }
    brick(g, onDoor(s, side, s.floor + 0.12, mix(Math.max(z0, a0), z1, 0.5), 0.05 + more), 0, 0, 0, (z1 - Math.max(z0, a0)) * 0.72, 0.17, 0.05, 0.02, k.low); plate(g, flat(side * (s.W - 0.058), s.floor + 0.207, mix(Math.max(z0, a0), z1, 0.5)), 0, 0, 0.03, (z1 - Math.max(z0, a0)) * 0.66, 0.012, C.gap, 0);
  }
}
/** Switches for the windows on the armrest of the driver, one on the other side. `turn` adds the handle of a window wound up by hand. */
export function windows(g: Geo, s: Room3, o: { z: number; out: number; y: number; base: number; key: number; crank?: boolean }): void {
  for (const side of [-1, 1]) { const x = side * (s.hw(o.y) - 0.034 - o.out * 0.52);
    if (o.crank) { const m = onDoor(s, side, o.y - 0.055, o.z + 0.12, 0.05); turned(g, m, 0, 0, [[0.026, 0], [0.024, 0.012], [0.015, 0.018], [0, 0.018]], 20, o.key); rod(g, m, [[0, 0, 0.016], [0.04 * side, 0.018, 0.022], [0.088 * side, 0.034, 0.02]], (t) => mix(0.009, 0.006, t), o.key, 8); turned(g, m, 0.088 * side, 0.034, [[0.012, 0.018], [0.013, 0.036], [0.009, 0.042], [0, 0.042]], 14, C.soft); continue; }
    const m = flat(x, o.y + 0.012, o.z, 0.05), n = side < 0 ? 2 : 1; brick(g, m, 0, 0, 0, 0.056, side < 0 ? 0.142 : 0.07, 0.008, 0.003, o.base); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const u = n > 1 ? (j ? 0.013 : -0.013) : 0, v = n > 1 ? -0.03 + i * 0.036 : 0; brick(g, m4.mul(m, at(u, v, 0.006, 0.16)), 0, 0, 0, 0.02, 0.026, 0.01, 0.003, o.key); tile(g, m4.mul(m, at(u, v, 0.0062, 0.16)), 0, 0.005, 0.009, 0.0016, C.mark, 0.0055); } if (side < 0) turned(g, m, 0, 0.053, [[0.011, 0.003], [0.01, 0.011], [0.0075, 0.013], [0, 0.0125]], 16, o.key); }
}

/** Pillars with their belts, frames of the side windows, headliner with visors and handles. `sky` opens the roof from z to z, that far to each side. */
export function frame(g: Geo, s: Room3, kind: Glazed, k: Cut, o: { sky?: [number, number, number]; lamp?: number; handles?: boolean; visor?: number } = {}): void {
  const { sill } = s, arm = s.hy + 0.2, house = greenhouse(g, kind, { post: k.post, seal: C.gap, door: k.top, dash: F.rubber }), roof = ceilingOf(kind), { X, z0 } = roof;
  for (const side of [-1, 1]) {
    for (const i of [1, 2]) cover(g, house, roof, side, i, sill + 0.03, k.post);
    { const at = (y: number, d: number): V3[] => [-0.06, -0.03, 0.035, 0.065].map((z, i): V3 => [side * (s.hw(y) - d - (i % 3 ? 0.012 : 0)), y, s.zB + z]), r = [at(s.floor, 0.02 + (k.rear ?? 0) * 0.5), at(sill - 0.03, 0.028 + (k.rear ?? 0) * 0.5), at(sill + 0.035, 0.012 + (k.rear ?? 0) * 0.5)]; skin(g, ONE, side < 0 ? r.map((q) => q.reverse()) : r, k.low); }
    { // belt: over its guide down to the floor beside the seat
      const y = sill + 0.25, mid = (h: number): number => { const [a, b] = house.post(1, Math.max(h, sill + 0.03)); return (a + b) / 2; }, wall = (h: number): number => house.at(h, mid(h)) || s.hw(h) - 0.03, a: V3 = [side * (wall(y) - 0.031), y, mid(y)], b: V3 = [side * (s.hw(arm - 0.12) - 0.125), arm - 0.12, mid(sill) + 0.02], w = 0.023, Q = (q: V3, z: number): V3 => [q[0], q[1], q[2] + z]; g.use(k.belt); if (side < 0) g.quad(Q(a, w), Q(b, w), Q(b, -w), Q(a, -w)); else g.quad(Q(a, -w), Q(b, -w), Q(b, w), Q(a, w));
      const m = at(side * (wall(y + 0.02) - 0.02), y + 0.02, mid(y + 0.02), 0, (-side * Math.PI) / 2); brick(g, m, 0, 0, 0, 0.066, 0.042, 0.022, 0.008, C.hard); plate(g, m, 0, -0.012, 0.05, 0.008, 0.003, C.gap, 0.0114); const t = at(side * (s.hw(sill) - 0.08), sill - 0.07, s.zB + 0.004, 0, (-side * Math.PI) / 2); brick(g, t, 0, 0.004, 0, 0.03, 0.036, 0.004, 0.0015, C.satin); brick(g, t, 0, 0.028, 0, 0.05, 0.022, 0.012, 0.004, C.soft);
    }
    let end = s.hz + s.rear; while (roof.wide(end) < roof.wide(s.hz + 0.45) * 0.96) end -= 0.01; // (behind that the edge of the headliner turns inwards, no place for a handle)
    if (o.handles !== false) for (const z of side > 0 ? [s.hz - 0.02, Math.min(s.hz + s.rear - 0.12, end - 0.11)] : [Math.min(s.hz + s.rear - 0.12, end - 0.11)]) { const first = g.vertexCount, P = (dz: number, x: number, y: number): V3 => { const p = X(0.05, z + dz); return [side * (-p[0] - x), p[1] - y, z + dz]; }; rod(g, ONE, [P(-0.1, 0, -0.004), P(-0.085, 0.012, 0.028), P(0, 0.014, 0.034), P(0.085, 0.012, 0.028), P(0.1, 0, -0.004)], 0.0085, k.roof, 8); settle(g, first); }
  }
  headliner(g, roof, k.roof, o.sky && { a: o.sky[0], b: o.sky[1], w: o.sky[2], frame: C.soft, shade: k.roof }); if (o.sky) { const z = o.sky[0] + 0.07; brick(g, at(0, X(1, z)[1] + 0.008, z, Math.PI / 2), 0, 0, 0, 0.16, 0.026, 0.012, 0.005, C.soft); }
  // visors, lamp
  for (const x of [-s.hx - 0.01, s.hx + 0.01]) { const v = visor(g, roof, x, 0.36, 0.15, o.visor ?? k.roof, C.hard); v.patch(-0.06, 0.04, 0.08, 0.115, C.hard); }
  { const z = z0 + 0.13, m = at(0, roof.high(z) + 0.004, z, Math.PI / 2 + Math.atan2(roof.high(z + 0.05) - roof.high(z - 0.05), 0.1)); brick(g, m, 0, 0, 0, 0.15, 0.19, 0.03, 0.012, o.lamp ?? C.hard); for (const x of [-0.034, 0.034]) { plate(g, m, x, -0.03, 0.05, 0.07, 0.012, F.paper, 0.0158); ring(g, m, x, -0.03, 0.05, 0.07, 0.012, bead(0.0025, 0.017), C.satin, 3); } keys(g, m4.mul(m, m4.translate(0, 0.05, 0.012)), 0, 0, 0.022, 0.014, 0.027, ['dot', 'phone', 'dot'], C.soft, { size: 0.007 }); }
}

/** The mirror shows what is behind the rear window. Its size, how round it is, and what holds it. */
export function mirror(g: Geo, s: Room3, w = 0.24, h = 0.062, r = 0.018, tab = false): M4 {
  const y = s.H - 0.085, p: V3 = [0, y, s.pane(y) + 0.13], e = v3.sub(s.eye, p), l = v3.len(e), n: V3 = [e[0] / l, e[1] / l - 0.02, e[2] / l + 1], m = at(...p, -Math.atan2(n[1], Math.hypot(n[0], n[2])), Math.atan2(n[0], n[2]));
  pillow(g, m, 0, 0, -0.012, w + 0.016, h + 0.016, 0.034, C.soft, { e: 0.35, f: 0.45, rings: 5 }); plate(g, m, 0, 0, w, h, r, C.glass, 0.0062); ring(g, m, 0, 0, w, h, r, [[0.006, -0.004], [0.006, 0.0055], [0.003, 0.0078], [0, 0.0072], [0, 0.005]], C.soft); if (tab) brick(g, m, 0, -h / 2 - 0.013, -0.004, 0.022, 0.018, 0.007, 0.003, C.soft);
  rod(g, ONE, [[0, y + 0.018, p[2] - 0.028], [0, y + 0.045, p[2] - 0.055], [0, s.H - 0.03, s.pane(s.H - 0.03) + 0.045]], 0.0095, C.soft, 8); brick(g, at(0, s.H - 0.035, s.pane(s.H - 0.035) + 0.035, 0.45), 0, 0, 0, 0.075, 0.075, 0.03, 0.01, C.soft); return m;
}

// ------------------------------------------------------------------------------------------------ seats
export interface Cloth { side: number; mid: number; /** Flutes of the middle part: how many, and whether they run up ('v') or across ('h'). */ flutes: number; way: 'v' | 'h'; seam?: number; metal?: number; shell?: number; /** Drawn on the middle part. */ on?: (g: Geo, m: M4, w: number, h: number) => void }
/** A quilted surface: `n` flutes, `d` deep, falling away at its edges. */
function quilt(g: Geo, m: M4, w: number, h: number, n: number, way: 'v' | 'h', d: number, dome: number, material: number): void { const nu = way === 'v' ? n * 4 : 8, nv = way === 'h' ? n * 4 : 8, rows: V3[][] = []; for (let j = 0; j <= nv; j++) rows.push(Array.from({ length: nu + 1 }, (_, i): V3 => { const u = i / nu, v = j / nv, q = Math.abs(Math.sin((way === 'v' ? u : v) * n * Math.PI)); return [(u - 0.5) * w, (v - 0.5) * h, d * Math.sqrt(q) + dome * (1 - Math.pow(2 * u - 1, 2)) * (1 - Math.pow(2 * v - 1, 4))]; })); skin(g, m, rows, material); }
/** A seat around the hips at `p`. The driver's own ends below the eyes (`back` 0), or nobody could look back over it. */
export function seat(g: Geo, p: V3, w: number, k: Cloth, back: 0 | 1 | 2 = 1, wings = 1): void {
  const m = m4.mul(m4.translate(...p), m4.rotX(0.331)), base = at(p[0], p[1] - 0.2, p[2] - 0.17, 0.09), top = back === 0 ? 0.42 : 0.6, b = 0.075 * wings, up = m4.mul(base, flat(0, 0, 0));
  pillow(g, base, 0, 0, 0, w, 0.15, 0.62, k.side, { e: 0.3, f: 0.3, rings: 8 }); for (const x of [-1, 1]) if (b > 0.02) pillow(g, base, x * (w / 2 - b * 0.55), 0.062, 0.01, b, 0.07, 0.54, k.side, { e: 0.8, f: 0.4, seg: 12, rings: 6 });
  const cw = w - 2 * b - 0.02, cm = m4.mul(up, m4.translate(0, 0.005, 0.0735)); quilt(g, cm, cw, 0.52, k.way === 'v' ? k.flutes : Math.round(k.flutes * 0.8), k.way, k.on ? 0.002 : k.way === 'v' ? 0.012 : 0.007, k.on ? 0.004 : 0.009, k.mid); k.on?.(g, m4.mul(cm, m4.translate(0, 0, 0.004)), cw, 0.5);
  const bm = m4.mul(m, m4.translate(0, top / 2 - 0.02, 0.225)); pillow(g, bm, 0, 0, 0.016, w * 0.95, top * 0.985, 0.088, k.shell ?? k.side, { e: 0.34, f: 0.45, rings: 8 }); pillow(g, bm, 0, 0.003, -0.012, w * 0.96, top, 0.112, k.side, { e: 0.34, f: 0.45, rings: 8 });
  for (const x of [-1, 1]) if (b > 0.02) pillow(g, bm, x * (w / 2 - b * 0.6 - 0.008), -0.03, -0.062, b, top * 0.8, 0.075, k.side, { e: 0.55, f: 0.6, seg: 14, rings: 6 }); const fm = m4.mul(bm, m4.mul(m4.translate(0, 0.0, -0.066), m4.rotY(Math.PI))); quilt(g, fm, cw * 0.97, top * 0.86, k.flutes, k.way, k.on ? 0.002 : k.way === 'v' ? 0.012 : 0.007, k.on ? 0.004 : 0.012, k.mid); k.on?.(g, m4.mul(fm, m4.translate(0, 0, 0.004)), cw * 0.95, top * 0.84);
  if (k.seam !== undefined) for (const x of [-1, 1]) { const X = x * (cw / 2 + 0.004); stitches(g, [m4.point(up, [X, -0.25, 0.081]), m4.point(up, [X, 0.25, 0.081])], m4.normal(up, [0, 0, 1]), k.seam); stitches(g, [m4.point(fm, [X, -top * 0.4, 0.009]), m4.point(fm, [X, top * 0.4, 0.009])], m4.normal(fm, [0, 0, 1]), k.seam); }
  if (back === 1) { pillow(g, m, 0, 0.705, 0.165, 0.27, 0.17, 0.1, k.side, { e: 0.45, f: 0.55, seg: 24, rings: 8 }); for (const x of [-0.055, 0.055]) rod(g, m, [[x, 0.55, 0.2], [x, 0.66, 0.175]], 0.006, k.metal ?? C.satin, 8); }
  if (back === 2) { pillow(g, m, 0, 0.62, 0.18, 0.25, 0.09, 0.09, k.side, { e: 0.45, f: 0.55, seg: 20, rings: 7 }); }
}
/** Both front seats, the bench behind, and what is under and behind them: carpet, shelf, wall of the boot. */
export function seating(g: Geo, s: Room3, k: Cloth, o: { carpet: number; shelf: number; mats: number; low?: boolean; driver?: Cloth }): void {
  const { hx, hy, hz, W, floor } = s; seat(g, [-hx, hy, hz], 0.5, o.driver ?? k, 0); seat(g, [hx, hy, hz], 0.5, k); const y = hy + s.c.more[1], z = hz + s.rear, w = (W - 0.1) * 0.78, x0 = W - 0.07 - w / 2, mid = 2 * (x0 - w / 2) + 0.03; for (const x of [-x0, x0]) seat(g, [x, y, z], w, k, o.low ? 2 : 1, 0.5); seat(g, [0, y, z + 0.012], mid, { ...k, on: undefined, flutes: Math.max(2, Math.round(k.flutes / 2)) }, 2, 0);
  const deck = s.low - 0.05, a = hz + s.rear + 0.36, b = s.back(s.low) + 0.04, X = s.hw(s.sill); g.use(o.shelf).quad([-X, deck, b], [X, deck, b], [X, deck, a], [-X, deck, a]); g.quad([-X, deck, b], [-X, s.low, b - 0.02], [X, s.low, b - 0.02], [X, deck, b]); g.quad([X, floor, a + 0.02], [-X, floor, a + 0.02], [-X, deck, a + 0.02], [X, deck, a + 0.02]);
  const F0 = floor + 0.001, zf = s.c.screen[0], zm = s.dz - 0.128; g.use(o.carpet).quad([-W + 0.02, F0, a + 0.03], [W - 0.02, F0, a + 0.03], [W - 0.02, F0, zm], [-W + 0.02, F0, zm]);
  /* beyond the mats everything is black: street lamps light the floor there although the dashboard stands above it */ g.use(C.gap).quad([-W + 0.02, F0, zm], [W - 0.02, F0, zm], [W - 0.02, F0, zf + 0.1], [-W + 0.02, F0, zf + 0.1]); g.quad([-W + 0.02, floor, zf + 0.14], [W - 0.02, floor, zf + 0.14], [W - 0.08, s.dy - 0.1, zf - 0.01], [-W + 0.08, s.dy - 0.1, zf - 0.01]);
  /* its sides, as far as the doors: without them the road shows beside the pedals */ { const X = W - 0.082, t = s.dy - 0.1, z0 = zf - 0.02, z1 = s.pane(s.dy) + 0.3; g.quad([-X, floor, z1], [-X, floor, z0], [-X, t, z0], [-X, t, z1]); g.quad([X, floor, z0], [X, floor, z1], [X, t, z1], [X, t, z0]); }
  for (const x of [-1, 1]) { const m = flat(x * (hx + 0.03), floor + 0.004, s.dz + 0.12); plate(g, m, 0, 0, 0.46, 0.5, 0.05, o.mats, 0.004); ring(g, m, 0, 0, 0.46, 0.5, 0.05, bead(0.006, 0.008), o.mats, 4); for (let i = -4; i <= 4; i++) brick(g, m, i * 0.045, 0, 0.005, 0.012, 0.4, 0.006, 0.002, o.mats); const r = flat(x * (hx + 0.03), floor + 0.004, hz + s.rear * 0.62); plate(g, r, 0, 0, 0.44, 0.3, 0.05, o.mats, 0.004); ring(g, r, 0, 0, 0.44, 0.3, 0.05, bead(0.006, 0.008), o.mats, 4); }
}
/** The buckles of the front belts beside the console. */ export function buckles(g: Geo, s: Room3, x: number): void { for (const q of [-1, 1]) { const m = at(q * x, s.hy - 0.03, s.hz + 0.06, -0.15); brick(g, m, 0, 0, 0, 0.02, 0.09, 0.036, 0.006, C.soft); brick(g, m, 0, 0.044, 0, 0.012, 0.008, 0.024, 0.002, C.red); rod(g, m, [[0, -0.04, 0], [0, -0.2, 0.04]], 0.008, C.soft, 6); } }
export function pedals(g: Geo, s: Room3, clutch: boolean, metal: number = F.rubber): void { const z = s.dz - 0.1, y = s.floor + 0.12, one = (x: number, w: number, h: number, dy = 0): void => { const m = at(-s.hx + x, y + dy, z, -0.55); brick(g, m, 0, 0, 0, w, h, 0.014, 0.004, metal); for (let i = 0; i < 4; i++) brick(g, m, 0, (i - 1.5) * h * 0.21, 0.008, w * 0.82, h * 0.07, 0.004, 0.001, C.gap); rod(g, m, [[0, h * 0.3, -0.01], [0, 0.3, -0.08]], 0.008, C.gap, 6); }; one(0.13, 0.05, 0.13, -0.02); one(0.01, clutch ? 0.065 : 0.11, 0.055, 0.03); if (clutch) one(-0.12, 0.065, 0.055, 0.03); else brick(g, at(-s.hx - 0.17, y - 0.02, z, -0.6), 0, 0, 0, 0.07, 0.17, 0.02, 0.006, metal); }
/** The column under the steering wheel with its stalks. `m` lies in the wheel: y up in its plane, z towards the driver. */
export function column(g: Geo, s: Room3, shell: number, stalk: number, o: { key?: boolean; ends?: number } = {}): M4 {
  const h = hubOf(s.c), m = m4.mul(at(...h.at, RAKE - Math.PI / 2), ONE); pillow(g, m, 0, -0.012, -0.12, 0.112, 0.105, 0.17, shell, { e: 0.5, f: 0.25, rings: 7 }); brick(g, m, 0, -0.012, -0.12, 0.1135, 0.0016, 0.13, 0.0005, C.gap);
  for (const x of [-1, 1]) { rod(g, m, [[x * 0.045, 0.006, -0.068], [x * 0.1, 0.014, -0.062], [x * 0.172, 0.032, -0.054]], (t) => mix(0.0062, 0.0088, smooth(0.2, 0.6, t)), stalk, 10); rod(g, m, [[x * 0.15, 0.0262, -0.0565], [x * 0.166, 0.0302, -0.0548]], 0.0104, o.ends ?? C.satin, 12); for (let i = 0; i < 3; i++) tile(g, m, x * (0.112 + i * 0.011), 0.0205 + i * 0.0024, 0.005, 0.0022, C.mark, -0.0528 + i * 0.0008); }
  if (o.key) { const k = m4.mul(m, at(0.058, -0.01, -0.13, 0, Math.PI / 2 - 0.5)); turned(g, k, 0, 0, [[0.018, -0.01], [0.017, 0.004], [0.012, 0.006], [0, 0.006]], 16, C.satin); brick(g, k, 0, 0, 0.022, 0.004, 0.026, 0.034, 0.001, C.soft); rod(g, k, [[0, -0.014, 0.034], [0.004, -0.05, 0.036], [0, -0.075, 0.03]], 0.0022, C.satin, 5); }
  return m;
}
/** A line on a surface, sunk: the edge of a lid. */ export function groove(g: Geo, m: M4, pts: readonly V2[], w = 0.0022, lift = 0.0008): void { for (let i = 0; i + 1 < pts.length; i++) strip(g, m, ...pts[i]!, ...pts[i + 1]!, w, C.gap, lift); }
