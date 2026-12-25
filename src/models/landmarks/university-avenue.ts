/**
 * The green middle of University Avenue on both sides of Queen Street: the South African War Memorial of 1910 (granite shaft, bronzes in
 * simple shapes of our own), planters whose rims are benches, and the monument to Sir Adam Beck, who brought electricity from Niagara,
 * with its water. Lawns and flowers come from beds.ts. The real median is a building site until the Ontario Line runs.
 */
import { Geo, m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { egg, limb, melt, sculpt, type Solid } from '../sdf.ts';
import { clean, Face, lookFrom, ringOffset, ringRect, shift, slab, sweep, TAU, text } from './kit.ts';
import { AVENUE, EARTH, KERBED, MEDIAN_POOLS, PLANTERS, RIM } from './beds.ts';
import { letters } from './letters.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -311, OZ = -594, sq = (r: number, x = 0, z = 0): number[] => ringRect(x - r, z - r, x + r, z + r);
const GRANITE = defineMaterial('lm.ua.granite', { color: [0.66, 0.65, 0.62], rough: 0.62, tex: 'granite' }), DARK = defineMaterial('lm.ua.granite.dark', { color: [0.36, 0.35, 0.34], rough: 0.4, tex: 'granite' }), CUT = defineMaterial('lm.ua.cut', { color: [0.2, 0.19, 0.18], rough: 0.8 });
const BRONZE = defineMaterial('lm.ua.bronze', { color: [0.2, 0.235, 0.19], rough: 0.5, metal: 0.4, tex: 'copper_patina', texSize: 2 }), GILT = defineMaterial('lm.ua.gilt', { color: [0.92, 0.68, 0.26], rough: 0.25, metal: 1 }), SLAT = defineMaterial('lm.ua.slat', { color: [0.5, 0.35, 0.22], rough: 0.7, tex: 'wood_planks' });
const WATER = defineMaterial('lm.ua.water', { color: [0.93, 0.95, 0.98], rough: 0.25, translucent: 0.12, emissive: [0.8, 0.92, 1], emit: 0.7, channel: Emit.Always, noSnow: true, atlas: 'spray' }), SHEEN = defineMaterial('lm.ua.sheen', { color: [0.3, 0.33, 0.34], rough: 0.08, noSnow: true });

/** Somebody in a long robe or a greatcoat, 1.8 m tall, looking along +z. `arms`: elbow and hand of the right (+x) and of the left one. */
export const figure = (arms: [V3, V3][], coat = false, hat = false): Solid => (x, y, z) => {
  const fold = coat ? 0 : 0.014 * Math.sin(Math.atan2(x, z) * 9 + y * 2) * Math.min(1, Math.max(0, (0.95 - y) * 3)), Z = z * 1.22;
  let d = coat ? melt(Math.max(limb(x, y, Z, [0, 0.2, 0], [0, 1.02, 0], 0.25, 0.16), 0.44 - y), Math.min(limb(x, y, z, [-0.1, 0.03, 0.03], [-0.09, 0.45, 0], 0.075, 0.1), limb(x, y, z, [0.11, 0.03, 0.08], [0.09, 0.45, 0], 0.075, 0.1)), 0.03) : limb(x, y, Z, [0, 0.1, 0], [0, 0.98, 0], 0.27 + fold, 0.15);
  d = melt(d, limb(x, y, Z, [0, 1, 0], [0, 1.34, 0], 0.15, 0.175), 0.12); d = melt(d, limb(x, y, z, [-0.17, 1.42, -0.01], [0.17, 1.42, -0.01], 0.07, 0.07), 0.12); d = melt(d, limb(x, y, z, [0, 1.42, 0], [0, 1.62, 0.02], 0.06, 0.05), 0.05); d = melt(d, egg(x, y, z, 0, 1.7, 0.02, 0.085, 0.115, 0.1), 0.03);
  d = hat ? melt(d, Math.min(egg(x, y, z, 0, 1.76, 0.01, 0.2, 0.03, 0.21), egg(x, y, z, 0, 1.79, 0, 0.1, 0.075, 0.115)), 0.02) : melt(d, egg(x, y, z, 0, 1.745, -0.04, 0.095, 0.09, 0.1), 0.03);
  arms.forEach(([e, h], i) => { const s: V3 = [i ? -0.2 : 0.2, 1.4, 0]; d = melt(d, limb(x, y, z, s, e, 0.066, 0.052), 0.05); d = melt(d, limb(x, y, z, e, h, 0.052, 0.036), 0.03); }); return Math.max(d, 0.004 - y);
};
/** The bronzes stand on y0; far away, or for rays, a coarse skin is enough. */
export function statue(g: Geo, hi: boolean, f: Solid, x: number, y0: number, z: number, size: number, turn = 0, cell = 0.056, reach = 0.55, top = 1.95): void {
  const p = new Geo(); p.use(BRONZE); sculpt(p, f, [-reach, -0.03, -0.42], [reach, top, 0.62], hi ? cell : cell * 2.6); g.append(p, m4.mul(m4.translate(x, y0, z), m4.mul(m4.rotY(turn), m4.scale(size))));
}

function memorial(g: Geo, hi: boolean): void {
  // three steps, a plinth, the pedestal
  g.use(GRANITE); [5.2, 4.75, 4.3].forEach((r, i) => g.extrude(sq(r), i ? 0.13 + i * 0.17 : 0.1, 0.3 + i * 0.17, { bottom: false })); g.use(DARK); g.extrude(sq(3.35), 0.64, 1.35, { bottom: false });
  g.use(GRANITE); const ped = sq(2.35); sweep(g, ped, true, hi ? [[0.3, 1.35], [0.3, 1.75], [0.12, 1.9], [0, 1.95], [0, 4.1], [0.1, 4.16], [0.1, 4.3], [0.34, 4.5], [0.34, 4.75], [-0.7, 4.95]] : [[0.3, 1.35], [0, 1.95], [0, 4.1], [0.34, 4.5], [-0.7, 4.95]]); g.cap(sq(1.7), 4.94);
  // shaft with sunk panels, capital and orb
  const shaft: V2[] = [[1.55, 4.9], [1.55, 5.3], [1.38, 5.42], [1.38, 6.0], [1.2, 6.12]], y1 = 17.2, r1 = 0.82; sweep(g, sq(0.001), true, [...shaft, [r1, y1]] as V2[]);
  for (const [a, c] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
    const at = (u: number, y: number, e = 0): V3 => { const r = 1.2 + ((y - 6.12) / (y1 - 6.12)) * (r1 - 1.2) + e; return [a * r + c * u, y, c * r - a * u]; }, w = (y: number) => 0.62 - (y - 6.12) * 0.018; if (!hi) continue;
    g.use(DARK); for (const [p, q] of [[6.8, 11.4], [12.1, 16.4]] as const) g.quad(at(-w(p), p, 0.012), at(w(p), p, 0.012), at(w(q), q, 0.012), at(-w(q), q, 0.012)); g.use(GRANITE); for (const [p, q] of [[6.8, 11.4], [12.1, 16.4]] as const) for (const u of [-0.5, 0, 0.5]) g.quad(at((u - 0.13) * w(p) * 1.35, p, 0.03), at((u + 0.13) * w(p) * 1.35, p, 0.03), at((u + 0.13) * w(q) * 1.35, q, 0.03), at((u - 0.13) * w(q) * 1.35, q, 0.03));
  }
  g.use(GRANITE); sweep(g, sq(0.001), true, hi ? [[0.82, 17.2], [0.95, 17.26], [0.95, 17.5], [0.84, 17.56], [0.84, 17.85], [1.12, 18.2], [1.12, 18.42], [0.5, 18.5], [0.5, 18.95], [0.02, 18.95]] : [[0.82, 17.2], [1.12, 18.2], [1.12, 18.42], [0.02, 18.95]]);
  g.use(BRONZE); if (hi) for (const [a, c] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) { const p: V3 = [a * 2.36, 3.05, c * 2.36], ring = Array.from({ length: 15 }, (_, i): V3 => { const t = (i / 14) * TAU; return [p[0] + c * Math.cos(t) * 0.5, p[1] + Math.sin(t) * 0.5, p[2] - a * Math.cos(t) * 0.5]; }); if (c !== 1) g.tube(ring, 0.085, 6, false); }
  g.ellipsoid([0, 19.25, 0], [0.42, 0.42, 0.42], hi ? 14 : 7, hi ? 9 : 5);
  // winged figure with a crown held high
  statue(g, hi, figure([[[0.3, 1.72, 0.06], [0.13, 2.05, 0.12]], [[-0.3, 1.72, 0.06], [-0.13, 2.05, 0.12]]]), 0, 19.55, 0, 1.75, 0, 0.066, 0.5, 2.15); g.use(GILT); g.tube(Array.from({ length: 13 }, (_, i): V3 => { const t = (i / 12) * TAU; return [Math.cos(t) * 0.24, 23.28, 0.21 + Math.sin(t) * 0.24]; }), 0.055, 5, false);
  g.use(BRONZE); for (const s of [-1, 1]) for (const back of [false, true]) g.surface(hi ? 6 : 2, hi ? 4 : 2, (u, v) => { const a = u * 1.15, r = 0.22 + 1.5 * a, y = 21.75 + 1.25 * Math.sin(a * 1.9) - v * (0.45 + 1.7 * Math.sin(0.35 + u * 2.5)) * (1 - 0.35 * u); return [s * r * 0.86, y + (back ? 0.02 : 0), -0.3 - 0.34 * Math.sin(u * 2.4) - (back ? 0.03 : 0)]; }, { flip: (s > 0) === back });
  // the group before the pedestal, on a ledge of its own: she sends them on their way
  g.use(GRANITE); g.extrude(ringRect(-2.1, 2.3, 2.1, 3.3), 1.35, 2.15, { bottom: false }); statue(g, hi, figure([[[0.36, 1.3, 0.2], [0.4, 1.38, 0.5]], [[-0.3, 1.12, 0.06], [-0.26, 0.86, 0.16]]]), 0, 2.15, 2.72, 1.55); statue(g, hi, figure([[[0.27, 1.12, 0.02], [0.24, 0.86, 0.13]], [[-0.28, 1.12, 0], [-0.24, 0.88, 0.14]]], true, true), 1.25, 2.15, 2.88, 1.42, 0.3); statue(g, hi, figure([[[0.27, 1.12, 0], [0.22, 0.95, 0.2]], [[-0.27, 1.12, 0.02], [-0.25, 0.85, 0.12]]], true, true), -1.25, 2.15, 2.88, 1.42, -0.3);
  if (!hi) return; const s = Face.from(-2.1, 3.3, 2.1, 3.3), n = Face.from(2.35, -2.35, -2.35, -2.35); letters(g, s, 'roman', 'SOUTH AFRICA', 2.1, 1.68, 0.26, { center: true, face: CUT, d: 0.006, tol: 0.025, track: 0.06 }); text(g, s, '1899-1902', 2.1, 1.44, 0.15, { center: true, face: CUT, d: 0.006, weight: 0.13 });
  letters(g, n, 'roman', 'TO THE MEMORY OF', 2.35, 2.3, 0.19, { center: true, face: CUT, d: 0.006, tol: 0.03 }); letters(g, n, 'roman', 'THE CANADIANS WHO FELL', 2.35, 2.03, 0.19, { center: true, face: CUT, d: 0.006, tol: 0.03 });
}

/** Sir Adam Beck before a pylon of granite; water comes down at its sides and runs to a basin with five jets. */
function beck(g: Geo, hi: boolean): void {
  const x = -310.2 - OX, z = -495.2 - OZ, f = Face.from(x - 1.3, z + 0.75, x + 1.3, z + 0.75); g.use(GRANITE); g.extrude(ringRect(x - 1.3, z - 2.6, x + 1.3, z + 2.9), 0.1, 0.42, { bottom: false });
  g.extrude(ringRect(x - 0.95, z - 1.1, x + 0.95, z + 0.75), 0.42, 5.7, { bottom: false }); g.extrude(ringRect(x - 0.7, z - 0.9, x + 0.7, z + 0.55), 5.7, 6.15, { bottom: false }); for (const s of [-1, 1]) g.extrude(ringRect(x + s * 1.1 - 0.17, z - 0.95, x + s * 1.1 + 0.17, z + 0.45), 0.42, 4.6, { bottom: false });
  g.use(DARK); g.extrude(ringRect(x - 0.75, z + 0.75, x + 0.75, z + 1.95), 0.42, 1.95, { bottom: false }); statue(g, hi, figure([[[0.29, 1.12, -0.03], [0.24, 0.87, 0.12]], [[-0.3, 1.13, 0.05], [-0.12, 1.12, 0.22]]], true), x, 1.95, z + 1.35, 1.6);
  g.use(SHEEN); for (const s of [-1, 1]) slab(g, f, 1.3 + s * 1.1 - 0.12, 0.42, 1.3 + s * 1.1 + 0.12, 4.6, -0.3, -0.28, 'tb'); const pool = shift(MEDIAN_POOLS[0]!, -OX, -OZ); g.use(GRANITE); sweep(g, pool, true, [[0.02, 0.1], [0.02, 0.5], [-0.26, 0.5], [-0.26, 0.05]]);
  if (hi) { const t = Face.from(x - 0.75, z + 1.95, x + 0.75, z + 1.95); letters(g, t, 'roman', 'ADAM BECK', 0.75, 1.2, 0.17, { center: true, face: GILT, d: 0.006, tol: 0.03 }); text(g, t, '1857-1925', 0.75, 0.93, 0.11, { center: true, face: GILT, d: 0.006, weight: 0.13 }); }
  const R = rng(1914), UV: [V2, V2, V2, V2] = [[0, 0], [1, 0], [1, 1], [0, 1]], strip = (px: number, y0: number, pz: number, w: number, h: number, b: number, dx = 0, dz = 0): void => { const c = Math.cos(b) * w, s = Math.sin(b) * w; g.quad([px - c, y0, pz - s], [px + c, y0, pz + s], [px + dx + c, y0 + h, pz + dz + s], [px + dx - c, y0 + h, pz + dz - s], UV); };
  for (const s of [-1, 1]) { const px = x + s * 1.1; g.beginPart({ kind: 'jet', pivot: [px, 0.42, z + 0.5], radius: 0 }); g.use(WATER); for (let i = 0; i < (hi ? 14 : 2); i++) strip(px + (R() - 0.5) * 0.2, 0.45 + R() * 3.2, z + 0.48 + R() * 0.03, hi ? 0.03 : 0.1, hi ? 0.9 : 3.9, 0); g.endPart(); }
  const cx = (pool[0]! + pool[2]!) / 2, zs = pool[1]!, len = pool[5]! - pool[1]!; for (let k = 0; k < 5; k++) { const pz = zs + ((k + 0.5) / 5) * len, tall = 1.25 + (k % 2 ? 0.1 : 0.5); g.beginPart({ kind: 'jet', pivot: [cx, 0.12, pz], radius: k * 0.6 }); g.use(WATER); for (let i = 0; i < (hi ? 26 : 2); i++) { const up = i < 9 || !hi, a = R() * TAU, q = up ? 0.04 * R() : 0.1 + 0.2 * R(), h = up ? tall * (0.7 + 0.35 * R()) : tall * (0.35 + 0.45 * R()); if (up) strip(cx + Math.cos(a) * q, 0.12, pz + Math.sin(a) * q, hi ? 0.03 : 0.12, h, R() * 3.1); else strip(cx + Math.cos(a) * q * 1.4, 0.12, pz + Math.sin(a) * q * 1.4, 0.02, h, a + 1.57, -Math.cos(a) * q * 1.1, -Math.sin(a) * q * 1.1); } g.endPart(); }
}

function build(hi: boolean): Geo {
  const g = new Geo(); memorial(g, hi); beck(g, hi);
  for (const r of PLANTERS) {
    const l = shift(r, -OX, -OZ); g.use(GRANITE); sweep(g, l, true, hi ? [[0, 0.1], [0, 0.53], [-0.03, 0.57], [-RIM + 0.02, 0.57], [-RIM, 0.55], [-RIM, 0.42]] : [[0, 0.1], [0, 0.57], [-RIM, 0.57], [-RIM, 0.42]]); g.use(M.soil); g.cap(ringOffset(l, -RIM + 0.02), EARTH - 0.02); if (!hi || r.length > 8) continue;
    // oak on the rim where people sit
    for (const e of [1, 3]) { const f = Face.from(l[e * 2]!, l[e * 2 + 1]!, l[(e * 2 + 2) % 8]!, l[(e * 2 + 3) % 8]!, 0.57); g.use(SLAT); for (const c of [0.26, 0.74]) for (let i = 0; i < 3; i++) { const a = f.len * c - 1.15, d = -0.03 - i * 0.125; slab(g, f, a, 0, a + 2.3, 0.045, d - 0.105, d, 'b'); g.quad(f.p(a + 2.3, 0, d - 0.105), f.p(a, 0, d - 0.105), f.p(a, 0.045, d - 0.105), f.p(a + 2.3, 0.045, d - 0.105)); } }
  }
  return clean(g);
}

export const universityAvenue: LandmarkDef = {
  id: 'university-avenue', name: 'South African War Memorial', blurb: 'Walter Allward made it in 1910, long before his great memorial at Vimy. It stands in the green middle of University Avenue; south of Queen Street, Sir Adam Beck looks down the avenue over his water.', x: OX, z: OZ, yaw: 0,
  clear: [], view: lookFrom(-307.4, -572, -311, -594),
  build() {
    // floodlights on the steps, aimed at the middle of the shaft
    const lights: PropLight[] = [[0, 4.95], [4.95, 0], [-4.95, 0], [0, -4.95]].map(([x, z]) => ({ pos: [x!, 0.55, z!], color: [1, 0.9, 0.74], intensity: 420, range: 30, dir: [-x! * 0.087, 0.9, -z! * 0.087], cone: 0.62 }));
    const bx = -310.2 - OX, bz = -495.2 - OZ; lights.push({ pos: [bx, 0.6, bz + 2.7], color: [1, 0.88, 0.7], intensity: 32, range: 9, dir: [0, 0.86, -0.5], cone: 0.9 }, { pos: [bx, 0.35, -480.4 - OZ], color: [0.85, 0.94, 1], intensity: 16, range: 8, dir: [0, 1, 0], cone: 1.4 });
    return { geo: build(true), far: build(false), lights, solid: [shift(sq(5.2), OX, OZ), ...PLANTERS, ...AVENUE.filter((p) => p.high > KERBED).map((p) => p.ring), ringRect(-311.5, -497.8, -308.9, -492.3), ringRect(-311.55, -485.25, -308.9, -475.55)] };
  },
};
