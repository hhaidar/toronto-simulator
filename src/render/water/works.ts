/**
 * What people have built around the harbour: cottages, sheds, the airport with its aircraft, lighthouses, chimneys, docks and
 * boats, and all the lights that go with them.
 */
import * as pc from 'playcanvas';
import { rng } from '../../core/geo.ts';
import { DOWNTOWN } from '../../shared/sheets.ts';
import { LAKE_Y } from '../../shared/geo-ref.ts';
import type { EnvState } from '../../shared/env.ts';
import { storage, upload } from '../gpu.ts';
import { rawMesh, wgslMaterial } from '../material.ts';
import type { HarbourFile } from './land.ts';
import { boxAround, M, paint, Shell, type Skin } from './shell.ts';
import { toWorld } from '../../shared/geo-ref.ts';
import { CARRIED, Flights, place } from './flights.ts';
import { dash8, lightPlane, motorBoat, motorBoatFar, rotor, sailBoat, sailBoatFar, wheel } from './craft.ts';
import worksSrc from './works.wgsl' with { type: 'text' };
import glowSrc from './glow.wgsl' with { type: 'text' };

export const LAYOUT = [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_NORMAL, components: 3 }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 2 }, { semantic: pc.SEMANTIC_TEXCOORD1, components: 4 }];
export const ATTRS = { aPos: pc.SEMANTIC_POSITION, aNormal: pc.SEMANTIC_NORMAL, aUv: pc.SEMANTIC_TEXCOORD0, aSkin: pc.SEMANTIC_TEXCOORD1 };
const CONCRETE = paint(0.33, 0.32, 0.3), GRAVEL = paint(0.2, 0.195, 0.185, M.Gravel), WOOD = paint(0.27, 0.225, 0.17, M.Plank), WHITE = paint(0.66, 0.66, 0.64), RED = paint(0.42, 0.045, 0.03);

/** Position, size (m), colour × strength, then seconds between flashes (0 = steady), share of that time lit, phase. */
export class Lights {
  readonly list: number[] = [];
  add(x: number, y: number, z: number, size: number, c: readonly [number, number, number], strength: number, every = 0, lit = 1, phase = 0): void { this.list.push(x, y, z, size, c[0] * strength, c[1] * strength, c[2] * strength, 0, every, lit, phase, 0); }
}
export const TINT = { white: [1, 0.96, 0.88], warm: [1, 0.66, 0.34], red: [1, 0.06, 0.03], green: [0.08, 1, 0.35], blue: [0.08, 0.25, 1], amber: [1, 0.55, 0.12] } as const;

/** All lights of a list in one draw call. */
export function glowing(device: pc.GraphicsDevice, L: Lights, frame: unknown): { mi: pc.MeshInstance; list: pc.StorageBuffer } {
  const p = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), m = new pc.Mesh(device), list = storage(device, new Float32Array(L.list)); m.setPositions(p); m.setIndices(new Uint16Array([0, 1, 2, 0, 2, 3])); m.update(pc.PRIMITIVE_TRIANGLES);
  const mat = wgslMaterial('Glow', glowSrc, { attributes: { aCorner: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }); mat.setParameter('frame', frame as any); mat.setParameter('lights', list as any); mat.setParameter('clock', 0);
  const mi = new pc.MeshInstance(m, mat, new pc.GraphNode('Lights')); mi.setInstancing(true); mi.instancingCount = L.list.length / 12; mi.cull = false; return { mi, list };
}

/** Many copies of one thing. */
interface Herd { shell: Shell; /** a simpler one, from `swap` metres on */ plain?: Shell; swap?: number; /** drawn up to this far */ reach: number; /** x, y, z, heading, size, random, how much it rocks on the waves, 0 */ at: number[]; /** radius and height of its middle, metres */ size: number; up: number; summer?: boolean }
/** A herd on the graphics card: whoever is in sight is listed every frame. */
class Drove {
  readonly parts: pc.MeshInstance[] = []; private readonly lists: Uint32Array[] = []; private readonly bufs: pc.StorageBuffer[] = [];
  constructor(private readonly h: Herd, device: pc.GraphicsDevice, make: (s: Shell) => pc.MeshInstance) {
    const all = storage(device, new Float32Array(h.at)); for (const s of h.plain ? [h.shell, h.plain] : [h.shell]) { const mi = make(s), list = new Uint32Array(h.at.length / 8), buf = storage(device, list); mi.setInstancing(true); mi.instancingCount = 0; mi.visible = false; mi.setParameter('herd', all as any); mi.setParameter('pick', buf as any); this.parts.push(mi); this.lists.push(list); this.bufs.push(buf); }
  }
  update(cam: { x: number; y: number; z: number }, P: ArrayLike<number>, winter: boolean): void {
    const { at, reach, size, up, swap = 1e9, summer } = this.h, n = [0, 0], r2 = reach * reach, s2 = swap * swap;
    if (!(summer && winter)) for (let i = 0; i < at.length; i += 8) { // out of the water before the ice comes
      const x = at[i]!, y = at[i + 1]! + up, z = at[i + 2]!, d2 = (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2; if (d2 > r2) continue; let out = false; for (let k = 0; k < 20; k += 4) if (P[k]! * x + P[k + 1]! * y + P[k + 2]! * z + P[k + 3]! < -size) { out = true; break; } if (out) continue;
      const l = d2 > s2 ? 1 : 0; this.lists[l]![n[l]!++] = i / 8;
    }
    this.parts.forEach((m, l) => { m.visible = n[l]! > 0; m.instancingCount = n[l]!; if (n[l]) upload(this.bufs[l]!, this.lists[l]!, 0, n[l]); });
  }
}

function buildings(s: Shell, file: HarbourFile, y: number): void {
  file.buildings.forEach((b, i) => {
    const kind = b[0]!, h = b[1]! / 10, ring = [b[2]! / 10, b[3]! / 10]; for (let k = 4; k < b.length; k += 2) ring.push((b[2]! + b[k]!) / 10, (b[3]! + b[k + 1]!) / 10);
    const r = rng(i * 7 + 3), rnd = r(), o = boxAround(ring), wall = (w: number): Skin => [kind, rnd, w, h], tone = 0.55 + 0.7 * r(), foot = y - 0.4; s.at(0, 0, 0);
    if (kind === 4) { const rad = Math.sqrt((o.l * o.w * Math.min(1, o.fill)) / Math.PI); if (o.l < o.w * 1.35) { s.turned(o.x, o.z, [[foot, rad], [h, rad]], 20, paint(0.4, 0.39, 0.36, M.Concrete)); return; } s.block(ring, foot, h, () => paint(0.4, 0.39, 0.36, M.Concrete), GRAVEL); return; }
    const house = kind === 0 && o.fill > 0.6 && o.w < 15, hall = kind === 1 && o.fill > 0.82 && o.w < 70;
    if (house || hall) { // two slopes over the enclosing rectangle
      const l = o.l / 2, w = o.w / 2, rise = house ? w * (0.62 + 0.3 * r()) : w * 0.24, eaves = house ? Math.max(2.5, h - rise * 0.6) : Math.max(3, h - rise), over = house ? 0.4 : 0.15, roof = house ? paint(0.1 * tone, 0.093 * tone, 0.088 * tone, M.Shingle) : paint(0.36 * tone, 0.38 * tone, 0.4 * tone, M.Sheet), W = (q: number): Skin => [kind, rnd, q, eaves];
      s.at(o.x, 0, o.z, o.yaw); s.block([-l, -w, l, -w, l, w, -l, w], foot, eaves, W, null); const top = eaves + rise, d = rise / w, lo = eaves - over * d;
      for (const q of [-1, 1]) { s.tri([q * l, eaves, -w * q], [q * l, eaves, w * q], [q * l, top, 0], [kind, rnd, 0.5, 0.5]); const a: [number, number, number] = [-q * (l + over), lo, q * (w + over)], b2: [number, number, number] = [q * (l + over), lo, q * (w + over)]; s.quad(b2, a, [-q * (l + over), top, 0], [q * (l + over), top, 0], roof); }
      if (house && r() > 0.45) s.box(l * (r() - 0.5), w * 0.35, eaves, 0.7, 0.7, rise + 0.5, paint(0.2, 0.09, 0.065));
      s.at(0, 0, 0); return;
    }
    const roof = kind === 1 ? paint(0.3 * tone, 0.31 * tone, 0.32 * tone, M.Sheet) : paint(0.23 * tone, 0.22 * tone, 0.21 * tone, M.Gravel); s.block(ring, foot, h, wall, roof);
    if (kind > 1 && o.l * o.w > 500 && o.fill > 0.7) { s.at(o.x, 0, o.z, o.yaw); for (let q = 0; q < 1 + Math.min(4, (o.l * o.w) / 1500); q++) s.box((r() - 0.5) * o.l * 0.6, (r() - 0.5) * o.w * 0.5, h, 2 + 4 * r(), 2 + 3 * r(), 1.2 + 1.4 * r(), CONCRETE); s.at(0, 0, 0); }
  });
}

/** Flat strip of width w along a line, `up` metres above the ground. */
const strip = (s: Shell, ax: number, az: number, bx: number, bz: number, w: number, y: number, k: Skin): void => { const l = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / l) * (w / 2), nz = ((bx - ax) / l) * (w / 2); s.quad([ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz], k); };
/** Segments of the digits 0–9: top, upper left, upper right, middle, lower left, lower right, bottom. */
const DIGITS = [0b1110111, 0b0010010, 0b1011101, 0b1011011, 0b0111010, 0b1101011, 0b1101111, 0b1010010, 0b1111111, 0b1111011];

function runways(s: Shell, file: HarbourFile, y: number, L: Lights): void {
  const line = paint(0.62, 0.62, 0.6), yellow = paint(0.5, 0.33, 0.02);
  file.runways.forEach((r, order) => {
    const p = r.pts.map((v) => v / 10), ends = [[p[0]!, p[1]!], [p[p.length - 2]!, p[p.length - 1]!]].sort((a, b) => a[0]! - b[0]!) as [number, number][], w = r.width, [a, b] = ends as [[number, number], [number, number]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, g = y + 0.03 + order * 0.012, m = g + 0.03;
    const at = (t: number, off: number): [number, number] => [a[0] + dx * t - dz * off, a[1] + dz * t + dx * off]; const seg = (t0: number, t1: number, off: number, wide: number, k = line) => { const [x0, z0] = at(t0, off), [x1, z1] = at(t1, off); strip(s, x0, z0, x1, z1, wide, m, k); };
    for (let t = 0; t < len; t += 60) { const [x0, z0] = at(t, 0), [x1, z1] = at(Math.min(len, t + 60), 0); strip(s, x0, z0, x1, z1, w, g, paint(0.075, 0.075, 0.077, M.Tarmac)); }
    for (const q of [-1, 1]) seg(0, len, q * (w / 2 - 0.8), 0.7); for (let t = 90; t < len - 110; t += 50) seg(t, t + 30, 0, 0.7);
    for (const [end, name] of [[0, r.name.split('/')[0]], [1, r.name.split('/')[1]]] as [number, string][]) { // names: the lower number is read when flying east
      const T = (t: number) => (end ? len - t : t); for (let i = 0; i < 8; i++) seg(T(6), T(30), (i - 3.5) * 3.2 + (i > 3 ? 0.8 : -0.8), 1.8); for (const q of [-1, 1]) { seg(T(230), T(268), q * 6.2, 4.4); }
      [...name].forEach((c, i) => { const bits = DIGITS[Number(c)]!, H = 11, W = 4.2, side = end ? -1 : 1, off = (i ? 1 : -1) * 3.6; const bar = (v: number, u: number, vert: boolean) => { const t = 40 + v, o = (off + u) * side; if (vert) seg(T(t - H / 4 - 0.4), T(t + H / 4 + 0.4), o, 0.95); else seg(T(t - 0.55), T(t + 0.55), o, W + 0.95); }; [[H, 0, false], [H * 0.75, -W / 2, true], [H * 0.75, W / 2, true], [H / 2, 0, false], [H * 0.25, -W / 2, true], [H * 0.25, W / 2, true], [0, 0, false]].forEach((q, n) => { if (bits & (64 >> n)) bar(q[0] as number, q[1] as number, q[2] as boolean); }); });
      for (let i = -5; i <= 5; i++) { const [x, z] = at(T(-2), i * 2.9); L.add(x, y + 0.35, z, 0.22, end ? TINT.red : TINT.green, 34); }
      if (order === 0) for (let i = 0; i < 4; i++) { const [x, z] = at(T(250), (end ? 1 : -1) * (w / 2 + 9 + i * 6)); L.add(x, y + 0.6, z, 0.3, i < 2 ? TINT.white : TINT.red, 60); }
    }
    for (let t = 0; t <= len; t += 55) for (const q of [-1, 1]) { const [x, z] = at(t, q * (w / 2 + 1.5)); L.add(x, y + 0.35, z, 0.2, t < 250 || t > len - 250 ? TINT.amber : TINT.white, 30); }
  });
  for (const t of file.taxi) for (let i = 2; i < t.length; i += 2) { const ax = t[i - 2]! / 10, az = t[i - 1]! / 10, bx = t[i]! / 10, bz = t[i + 1]! / 10, l = Math.hypot(bx - ax, bz - az); if (l < 0.5) continue; strip(s, ax, az, bx, bz, 0.4, y + 0.045, yellow); const nx = -(bz - az) / l, nz = (bx - ax) / l; for (let d = 20; d < l; d += 45) for (const q of [-9.5, 9.5]) L.add(ax + ((bx - ax) * d) / l + nx * q, y + 0.3, az + ((bz - az) * d) / l + nz * q, 0.16, TINT.blue, 16); }
}

/** The other sheets see one of them from far away: the CN Tower, which on its own sheet is a model of src/models/landmarks. */
function tower(s: Shell, y: number, L: Lights): void {
  const [x, z] = toWorld(43.6426, -79.3871), shaft = paint(0.4, 0.39, 0.365, M.Concrete); s.at(x, 0, z).turned(0, 0, [[y - 0.5, 25], [28, 19], [90, 14], [200, 10.5], [334, 8]], 12, shaft); s.turned(0, 0, [[446, 4.6], [447, 7.6], [454, 7.6], [457, 3.4]], 16, WHITE); s.turned(0, 0, [[356, 6.5], [447, 4.6]], 12, shaft);
  s.turned(0, 0, [[333, 9], [336, 17], [340, 21.5], [344, 19.5], [351, 19.5], [354, 15], [357, 8]], 24, (i) => (i === 3 ? paint(0.05, 0.07, 0.09, M.Pane) : WHITE)); s.turned(0, 0, [[457, 2.4], [505, 1.6], [553, 0.35]], 8, WHITE);
  for (const [h, r] of [[555, 0], [505, 1.8], [343, 22]] as const) for (let i = 0; i < (r ? 3 : 1); i++) L.add(x + Math.cos(i * 2.1) * r, h, z + Math.sin(i * 2.1) * r, 0.8, TINT.red, 60, 2.4, 0.5, 0);
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; L.add(x + Math.cos(a) * 20, 347.5, z + Math.sin(a) * 20, 0.9, TINT.warm, 22); }
}

function landmarks(s: Shell, y: number, L: Lights): void {
  const red2 = (h: number, x: number, z: number, r: number) => { for (let i = 0; i < 3; i++) L.add(x + Math.cos(i * 2.1) * r, h, z + Math.sin(i * 2.1) * r, 0.5, TINT.red, 26, 2.4, 0.5, 0); };
  const stack = (x: number, z: number, h: number, r0: number, r1: number, bands: boolean) => { const n = 14; s.at(x, 0, z).turned(0, 0, Array.from({ length: n + 1 }, (_, i) => [y - 0.5 + (h * i) / n, r0 + (r1 - r0) * Math.pow(i / n, 0.8)] as [number, number]), 24, (i) => (bands && i >= n - 4 ? (i % 2 ? WHITE : RED) : paint(0.36, 0.35, 0.325, M.Concrete))); red2(h + 0.6, x, z, r1); red2(h * 0.6, x, z, r0 + (r1 - r0) * 0.6 + 0.3); };
  stack(3649, 1163, 215, 9.5, 5, false); stack(5126, 402, 185, 8, 4.5, false); stack(3376, 404, 137, 7, 4, false); stack(4020, 326, 60, 3.5, 2.4, false);
  // Gibraltar Point, 1808: a tapering tower of grey stone with a red lantern
  s.at(-1397, 0, 3447).turned(0, 0, [[y - 0.3, 3.9], [8, 3.25], [16, 2.75], [21, 2.5]], 6, paint(0.31, 0.29, 0.25, M.Concrete)); s.turned(0, 0, [[21, 3.3], [21.4, 3.4]], 12, WHITE); s.turned(0, 0, [[21.4, 1.6], [23.6, 1.6]], 10, paint(0.9, 0.62, 0.3, M.Pane)); s.turned(0, 0, [[23.6, 2.1], [25.1, 0.15]], 10, RED); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; s.bar([Math.cos(a) * 3.2, 21.4, Math.sin(a) * 3.2], [Math.cos(a) * 3.2, 22.4, Math.sin(a) * 3.2], 0.05, RED); } L.add(-1397, 22.6, 3447, 0.9, TINT.white, 22, 7, 0.14, 0);
  const beacon = (x: number, z: number, h: number, c: Skin, tint: readonly [number, number, number], every: number) => { s.at(x, 0, z).turned(0, 0, [[-2.5, 3.2], [y + 0.4, 3]], 14, CONCRETE); s.turned(0, 0, [[y + 0.4, 1.15], [h, 0.8]], 12, c); s.turned(0, 0, [[h, 1.35], [h + 0.25, 1.35]], 12, WHITE); s.turned(0, 0, [[h + 0.25, 0.5], [h + 1.3, 0.5], [h + 1.9, 0.05]], 10, c); L.add(x, h + 0.8, z, 0.45, tint, 60, every, 0.22, (x % 7) / 7); };
  beacon(1836, 4432, 12, RED, TINT.red, 5); beacon(2240, 2082, 8, RED, TINT.red, 4); beacon(1861, 1583, 6, paint(0.03, 0.2, 0.08), TINT.green, 4); beacon(222, 1848, 5, RED, TINT.red, 3); beacon(-1074, 1338, 5, paint(0.03, 0.2, 0.08), TINT.green, 3.5); beacon(1836, 2628, 5, paint(0.03, 0.2, 0.08), TINT.green, 6); beacon(4439, 1946, 6, RED, TINT.red, 5);
  // the tower of the airport
  s.at(-1932, 0, 1349, 0.3).box(0, 0, y - 0.3, 12, 9, 5, [M.Glass, 0.3, 12, 5], GRAVEL).box(0, 0, y, 5.6, 5.6, 19, WHITE); s.turned(0, 0, [[19, 3.6], [20.4, 5.1]], 8, paint(0.3, 0.31, 0.33), false); s.turned(0, 0, [[20.4, 4.7], [23.4, 5.5]], 8, paint(0.05, 0.12, 0.09, M.Pane)); s.turned(0, 0, [[23.4, 5.8], [24.2, 5.6]], 8, WHITE); s.bar([1, 24.2, 0], [1, 30, 0], 0.08, WHITE).bar([-1.6, 24.2, 1], [-1.6, 28, 1], 0.06, WHITE); L.add(-1931, 30.2, 1349, 0.35, TINT.red, 40, 0); L.add(-1933, 25.2, 1349, 0.7, TINT.white, 90, 6, 0.07, 0); L.add(-1933, 25.2, 1349, 0.7, TINT.green, 90, 6, 0.07, 0.5);
  // Cinesphere and its legs
  s.at(-3486, 0, 1187).ball(0, 13.5, 0, 17.5, 20, 40, paint(0.6, 0.6, 0.6, M.Lattice)); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.3; s.bar([Math.cos(a) * 12, -2.6, Math.sin(a) * 12], [Math.cos(a) * 13.4, 6, Math.sin(a) * 13.4], 0.7, WHITE, 8); }
  // Ontario Place: five white boxes hung between masts above the water, joined by glazed bridges
  const pods = [[-3501.5, 1085], [-3458, 1087], [-3462, 1130], [-3419, 1133], [-3376, 1136.5]] as const, tube = (ax: number, az: number, bx: number, bz: number) => { const l = Math.hypot(bx - ax, bz - az); s.at((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(bz - az, bx - ax)).box(0, 0, 9.2, l, 3.4, 3.1, [M.Glass, 0.42, l, 3.1], WHITE); s.box(0, 0, 8.7, l, 3.8, 0.5, WHITE); };
  for (const [x, z] of pods) {
    s.at(x, 0, z, Math.PI / 4 + 0.03).box(0, 0, 8, 26, 26, 2.4, WHITE, null).box(0, 0, 10.4, 25.4, 25.4, 3.3, [M.Glass, 0.42, 25.4, 3.3], null).box(0, 0, 13.7, 26, 26, 2.9, WHITE).quad([-13, 8, -13], [13, 8, -13], [13, 8, 13], [-13, 8, 13], WHITE).box(0, 0, 16.6, 7, 7, 1.8, WHITE);
    for (const a of [-8.4, 8.4]) for (const b of [-8.4, 8.4]) { s.bar([a, -2.6, b], [a, 30, b], 0.42, WHITE, 8); for (const [c, d] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) s.bar([a, 29.4, b], [a + c * 4.4, 16.7, b + d * 4.4], 0.05, WHITE, 3); }
  }
  for (let i = 1; i < 5; i++) { const [ax, az] = pods[i - 1]!, [bx, bz] = pods[i]!, l = Math.hypot(bx - ax, bz - az), f = 14 / l; tube(ax + (bx - ax) * f, az + (bz - az) * f, bx - (bx - ax) * f, bz - (bz - az) * f); } tube(-3449, 968, -3456, 1070); tube(-3462, 1147, -3463.4, 1174);
  // wind turbine at Exhibition Place; the rotor turns, see Works
  s.at(-3913, 0, 747).turned(0, 0, [[y - 0.3, 2.3], [30, 1.8], [64, 1.25]], 20, WHITE); s.box(0.8, 0, 63.6, 7.2, 2.6, 2.7, WHITE); L.add(-3913, 67.2, 747, 0.5, TINT.red, 40, 2, 0.4, 0);
  // carillon
  s.at(-3715, 0, 630); for (let i = 0; i < 3; i++) { const a = i * 2.094; s.bar([Math.cos(a) * 1.7, y, Math.sin(a) * 1.7], [Math.cos(a) * 1.1, 26, Math.sin(a) * 1.1], 0.6, WHITE, 6); }
  // radio masts behind the filtration plant
  for (const [x, z] of [[-870, 3048], [-860, 3100], [-944, 3176], [-952, 3125], [-961, 3074], [-851, 3151]] as const) { s.at(x, 0, z); for (let i = 0; i < 7; i++) for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [0, 0.5]] as const) s.bar([a, y + i * 8, b], [a, y + (i + 1) * 8, b], 0.09, i % 2 ? WHITE : RED); L.add(x, 57, z, 0.4, TINT.red, 26, 0); L.add(x, 28, z, 0.35, TINT.red, 16, 0); }
  // Centreville: the frame of the big wheel, a tent and two booths
  s.at(-232, 0, 2990, 0.5); for (const q of [-1.6, 1.6]) for (const d of [-5.2, 5.2]) s.bar([d, y, q * 1.6], [0, 11.4, q], 0.2, WHITE, 6); s.at(-364, 0, 2940).turned(0, 0, [[y + 3.4, 6.4], [y + 7.2, 0.2]], 16, (i) => (i % 2 ? WHITE : RED)); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; s.bar([Math.cos(a) * 5.8, y, Math.sin(a) * 5.8], [Math.cos(a) * 5.8, y + 3.6, Math.sin(a) * 5.8], 0.09, WHITE); L.add(-364 + Math.cos(a) * 6.2, y + 3.5, 2940 + Math.sin(a) * 6.2, 0.16, TINT.warm, 14); }
  s.at(0, 0, 0);
}

function docks(s: Shell, file: HarbourFile, y: number, boats: number[]): void {
  const r = rng(99);
  for (const p of file.piers) {
    const w = p[0]! / 10, low = w < 4, top = low ? LAKE_Y + 0.55 : y + 0.02;
    for (let i = 3; i < p.length; i += 2) {
      const ax = p[i - 2]! / 10, az = p[i - 1]! / 10, bx = p[i]! / 10, bz = p[i + 1]! / 10, l = Math.hypot(bx - ax, bz - az); if (l < 0.4) continue; const yaw = Math.atan2(bz - az, bx - ax);
      s.at((ax + bx) / 2, 0, (az + bz) / 2, yaw).box(0, 0, top - (low ? 0.5 : 0.9), l, w, low ? 0.5 : 0.9, paint(0.2, 0.17, 0.13), WOOD); for (let d = -l / 2 + 1; d < l / 2; d += 9) for (const q of [-1, 1]) s.bar([d, -3, q * (w / 2 + 0.14)], [d, top + (low ? 0.9 : 0.35), q * (w / 2 + 0.14)], 0.13, paint(0.13, 0.11, 0.09), 5);
      if (low && l > 7 && az > 900) for (let d = 3; d < l - 1.5; d += 4.6) for (const q of [-1, 1]) if (r() < 0.62) { const size = 0.8 + 0.42 * r(), off = q * (w / 2 + 4.9 * size), c = Math.cos(yaw), sn = Math.sin(yaw), t = d - l / 2; boats.push((ax + bx) / 2 + t * c - off * sn, LAKE_Y, (az + bz) / 2 + t * sn + off * c, yaw - (q * Math.PI) / 2 + (r() > 0.8 ? Math.PI : 0), size, r(), 1, 0); }
    }
  }
  s.at(0, 0, 0); for (const d of file.decks) s.block(d.map((v) => v / 10), -2.6, y + 0.02, () => CONCRETE, WOOD);
}

export class Works {
  readonly parts: pc.MeshInstance[] = [];
  private readonly turning: { node: pc.GraphNode; mi: pc.MeshInstance; speed: (e: EnvState) => number; angle: number; pose: (n: pc.GraphNode, a: number) => void }[] = []; private readonly glow: pc.MeshInstance; private readonly herds: Drove[] = [];
  private readonly mat: pc.ShaderMaterial; private readonly flights: Flights | null; private readonly fleet: { node: pc.GraphNode; /** parked, propellers turning, wheels in */ looks: pc.MeshInstance[]; seen: boolean }[] = []; private readonly carried: Float32Array; private readonly carriedAt: number; private readonly lightList: pc.StorageBuffer; private readonly ground: number;

  constructor(private readonly device: pc.GraphicsDevice, file: HarbourFile, y: number, private readonly bind: Record<string, unknown>, lamps: Float32Array) {
    const s = new Shell(), L = new Lights(), boats: number[] = [], herds: Herd[] = [], free = [2, 4, 8]; this.mat = this.material(false); this.ground = y + 0.05;
    buildings(s, file, y); runways(s, file, y, L); (DOWNTOWN ? landmarks : tower)(s, y, L); docks(s, file, y, boats); this.parts.push(this.solid(s, 'Works'));
    // boats at their berths; every fourth has an engine and no mast
    for (let i = 0; i < file.moorings.length; i += 2) { const r = rng(i + 5); boats.push(file.moorings[i]! / 10, LAKE_Y, file.moorings[i + 1]! / 10, 0.4 + 0.3 * r(), 0.85 + 0.3 * r(), r(), 1, 0); }
    const split = (f: (r: number) => boolean) => boats.filter((_, i) => f(boats[i - (i % 8) + 5]!)); herds.push({ shell: sailBoat(), plain: sailBoatFar(), swap: 260, reach: 4200, size: 9, up: 5, at: split((r) => r < 0.74), summer: true }, { shell: motorBoat(), plain: motorBoatFar(), swap: 200, reach: 4200, size: 6, up: 1, at: split((r) => r >= 0.74), summer: true });
    // aircraft; some stands are left free for the ones that come and go
    const big = file.stands.filter((_, i) => !free.includes(i)).flatMap(([x, z, a], i) => { const h = (a! * Math.PI) / 180; return [x! / 10 - Math.cos(h) * 13, y + 0.04, z! / 10 - Math.sin(h) * 13, h, 1, (i * 0.37) % 1, 0, 0]; }); herds.push({ shell: dash8(), at: big, reach: 6000, size: 20, up: 4 });
    const few: number[] = []; for (let i = 0; i < file.small.length; i += 2) { const r = rng(i + 77); few.push(file.small[i]! / 10, y + 0.04, file.small[i + 1]! / 10, 1.2 + 0.5 * r(), 1, r(), 0, 0); } herds.push({ shell: lightPlane(), at: few, reach: 2500, size: 8, up: 1.5 });
    const lampPost = new Shell().bar([0, 0, 0], [0, 5.2, 0], 0.07, paint(0.05, 0.052, 0.055), 5); lampPost.bar([0, 5.2, 0], [0.9, 5.4, 0], 0.04, paint(0.05, 0.052, 0.055)).box(0.95, 0, 5.32, 0.5, 0.22, 0.12, paint(0.07, 0.07, 0.07)); const posts: number[] = [];
    for (let i = 0; i < lamps.length; i += 2) { posts.push(lamps[i]!, y, lamps[i + 1]!, (i * 2.4) % 6.283, 1, 0, 0, 0); L.add(lamps[i]!, y + 5.25, lamps[i + 1]!, 0.24, TINT.warm, 17); } herds.push({ shell: lampPost, at: posts, reach: 420, size: 4, up: 2.7 });
    const buoy = new Shell().turned(0, 0, [[-0.3, 0.5], [0.45, 0.42], [1.1, 0.12]], 10, paint(0.6, 0.12, 0.03)); const float: number[] = []; for (let i = 0; i < file.buoys.length; i += 3) { const x = file.buoys[i]! / 10, z = file.buoys[i + 1]! / 10, side = file.buoys[i + 2]!; float.push(x, LAKE_Y, z, 0, side ? 1.8 : 1, 0.3, 1, 0); if (side) L.add(x, LAKE_Y + 2.2, z, 0.3, i % 2 ? TINT.green : TINT.red, 40, 4, 0.2, i / 7); } herds.push({ shell: buoy, at: float, reach: 2500, size: 3, up: 1 });
    const inst = this.material(true); for (const h of herds) { if (!h.at.length) continue; const d = new Drove(h, device, (q) => this.solid(q, 'Herd', inst)); this.herds.push(d); this.parts.push(...d.parts); }
    // things that turn
    const add = (shell: Shell, speed: (e: EnvState) => number, pose: (n: pc.GraphNode, a: number) => void) => { const node = new pc.GraphNode('Turning'), mi = this.solid(shell, 'Turning', this.mat, node); this.parts.push(mi); this.turning.push({ node, mi, speed, angle: 0, pose }); };
    if (DOWNTOWN) add(rotor(26), (e) => Math.min(2.4, 0.18 + e.wind * 0.16), (n, a) => { n.setPosition(-3916.9, 65, 747); n.setEulerAngles((a * 180) / Math.PI, 0, 0); });
    if (DOWNTOWN) add(wheel(9.4, 12), () => 0.16, (n, a) => { n.setPosition(-232, 11.4 + 0, 2990); n.setRotation(new pc.Quat().setFromEulerAngles(0, (-0.5 * 180) / Math.PI, 0).mul(new pc.Quat().setFromEulerAngles(0, 0, (a * 180) / Math.PI))); });
    this.flights = DOWNTOWN ? new Flights(free.map((i) => file.stands[i]!).map(([x, z, a]) => [x! / 10, z! / 10, (a! * Math.PI) / 180] as const)) : null; const planes = this.flights?.count ?? 0, looks = planes ? [dash8(), dash8(true, true), dash8(false, true)].map((q) => this.solid(q, 'Flight')) : [];
    for (let i = 0; i < planes; i++) { const node = new pc.GraphNode('Flight'), mine = looks.map((l) => { const mi = new pc.MeshInstance(l.mesh!, this.mat, node); mi.cull = false; mi.visible = false; return mi; }); this.fleet.push({ node, looks: mine, seen: false }); this.parts.push(...mine); }
    this.carriedAt = L.list.length; for (let i = 0; i < planes * CARRIED.length; i++) L.add(0, -50, 0, 0, TINT.white, 0); this.carried = new Float32Array(planes * CARRIED.length * 12);
    const glow = glowing(device, L, this.bind.frame); this.glow = glow.mi; this.lightList = glow.list; this.parts.push(this.glow);
    console.info(`works: ${s.v.length / 12} vertices, ${boats.length / 8} boats, ${big.length / 8} airliners, ${lamps.length / 2} lamps, ${L.list.length / 12} lights`);
  }

  update(env: EnvState, dt: number, time: number, cam: { x: number; y: number; z: number }, planes: ArrayLike<number>): void {
    for (const t of this.turning) { const old = t.node.getWorldTransform().clone(); t.angle = (t.angle + t.speed(env) * dt) % (Math.PI * 2); t.pose(t.node, t.angle); t.mi.setParameter('before', old.data as any); }
    for (const h of this.herds) h.update(cam, planes, env.season === 3);
    this.glow.setParameter('clock', time % 8400); this.carried.fill(0);
    this.fleet.forEach((f, i) => {
      const p = this.flights!.at(i, time); f.looks.forEach((m, k) => { m.visible = !!p && k === (p.gear ? (p.spin ? 1 : 0) : 2); }); if (!p) { f.seen = false; return; } const old = f.node.getWorldTransform().clone(); place(f.node, p, this.ground); const now = f.node.getWorldTransform(), was = f.seen ? old : now.clone(); f.seen = true; for (const m of f.looks) m.setParameter('before', was.data as any);
      if (!p.spin) return; const v = new pc.Vec3(), nose = now.getX(new pc.Vec3());
      CARRIED.forEach((c, k) => { if (c[12] && (!p.airborne || p.pitch > 0.09) && p.y < 1) return; now.transformPoint(v.set(c[0]!, c[1]!, c[2]!), v); const ahead = c[12] ? Math.max(0, (nose.x * (cam.x - v.x) + nose.y * (cam.y - v.y) + nose.z * (cam.z - v.z)) / Math.hypot(cam.x - v.x, cam.y - v.y, cam.z - v.z)) ** 6 : 1; this.carried.set([v.x, v.y, v.z, c[3]!, c[4]! * c[7]! * ahead, c[5]! * c[7]! * ahead, c[6]! * c[7]! * ahead, c[11]!, c[8]!, c[9]!, c[10]! + i * 0.3, 0], (i * CARRIED.length + k) * 12); });
    });
    if (this.carried.length) upload(this.lightList, this.carried, this.carriedAt * 4);
  }

  private material(many: boolean): pc.ShaderMaterial { const m = wgslMaterial(many ? 'Herd' : 'Works', worksSrc, { attributes: ATTRS, cull: pc.CULLFACE_NONE, defines: { HERD: many } }); for (const k in this.bind) m.setParameter(k, this.bind[k] as any); m.setParameter('before', new pc.Mat4().data as any); return m; }
  private solid(s: Shell, name: string, mat = this.mat, node = new pc.GraphNode(name)): pc.MeshInstance {
    const { v, idx, count } = s.arrays, mi = new pc.MeshInstance(rawMesh(this.device, v, LAYOUT, count, idx, [-9000, -5, -9000], [9000, 230, 9000]), mat, node); mi.cull = false; return mi;
  }
}
