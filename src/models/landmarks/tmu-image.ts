/**
 * The Image Centre and the School of Image Arts, 33 Gould Street (Diamond Schmitt, 2012, round a brewery warehouse of the fifties). Walls of milky glass
 * panes that hang in front of white plaster and glow in changing colours after dark, two clear storeys over the corner at Bond Street, a clear ground floor
 * at the pond with a long printed band above it. Levels and corners after the City's 3D massing model, the rest after photographs (docs/credits/landmarks.md).
 */
import { Geo, rng } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { beam, clean, type Face, lookFrom, rect, sheet, slab, text } from './kit.ts';
import { hall, type HallName } from './halls.ts';
import { GL, L } from './mats.ts';
import { leaves, site } from './tmu-kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = 474.5, OZ = -1066, { P, F, R } = site(OX, OZ);
/** Laminated glass, 0.9 by 2.4 m a pane, lamps behind each one: the colours come from the shader (ledAt in common.wgsl). */
const MILK = defineMaterial('lm.img.milk', { color: [0.655, 0.69, 0.66], rough: 0.24, noSnow: true, emissive: [1, 1, 1], emit: 1.15, channel: Emit.Led }), GAP = defineMaterial('lm.img.gap', { color: [0.36, 0.4, 0.385], rough: 0.7, noSnow: true });
const DARK = defineMaterial('lm.img.frame', { color: [0.045, 0.05, 0.055], rough: 0.42, metal: 0.4, noSnow: true }), PLASTER = defineMaterial('lm.img.plaster', { color: [0.68, 0.69, 0.67], rough: 0.85, tex: 'plaster' }), BASE = defineMaterial('lm.img.base', { color: [0.2, 0.205, 0.21], rough: 0.5, tex: 'granite' });
const GREENISH = defineMaterial('lm.img.stair', { color: [0.1, 0.15, 0.08], rough: 0.06, glass: true, noSnow: true, emissive: [0.72, 1, 0.35], emit: 0.75, channel: Emit.Interior }), PRINT = ([[0.62, 0.62, 0.6], [0.36, 0.36, 0.355], [0.16, 0.16, 0.16], [0.045, 0.045, 0.047]] as const).map((c, i) => defineMaterial(`lm.img.print.${i}`, { color: [...c], rough: 0.3, noSnow: true, emissive: [...c], emit: 0.35, channel: Emit.Night }));
const G = 0.15, A = 3.2, B = 7.7, C = 13.4, D = 15.3, E = 17.9;

/** Panes of milky glass in front of a wall, from (u0, v0) to (u1, v1). */
function milk(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number): void {
  if (!hi) { g.use(MILK); sheet(g, f, rect(u0, v0, u1, v1), [], 0.1); return; }
  g.use(GAP); slab(g, f, u0 + 0.006, v0, u1 - 0.006, v1 + 0.006, -0.02, 0.085); g.use(MILK); const n = Math.max(1, Math.round((u1 - u0) / 0.9)), m = Math.max(1, Math.round((v1 - v0) / 2.4)), w = (u1 - u0) / n, h = (v1 - v0) / m;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) sheet(g, f, rect(u0 + i * w + 0.012, v0 + j * h + 0.012, u0 + (i + 1) * w - 0.012, v0 + (j + 1) * h - 0.012), [], 0.1);
}
/** Clear glass from floor to floor behind upright blades. */
function clear(g: Geo, hi: boolean, f: Face, h: HallName, floor: number, v0: number, v1: number, u0 = 0, u1 = f.len): void { g.use(hi ? hall(h) : GL.cool); sheet(g, f, rect(u0, v0, u1, v1), [], 0, [0, -floor]); }
function blades(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, d = 0.2, step = 1.02): void { g.use(DARK); const n = Math.round((u1 - u0) / step); for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; slab(g, f, u - 0.025, v0, u + 0.025, v1, 0.02, d, 'tb'); } }

/** The long print over the ground floor by the pond: trunks of birches in snow, an invention of ours. */
function print(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number): void {
  g.use(PRINT[hi ? 0 : 1]!); sheet(g, f, rect(u0, v0, u1, v1), [], 0.06); if (!hi) return; const r = rng(33), at = (u: number): number => Math.min(u1, Math.max(u0, u));
  const hill = (base: number, amp: number, k: number, ph: number, m: number, d: number): void => { g.use(PRINT[m]!); const n = 24; for (let i = 0; i < n; i++) { const a = u0 + ((u1 - u0) * i) / n, b = u0 + ((u1 - u0) * (i + 1)) / n, y = (u: number): number => Math.min(v1, base + amp * Math.sin(u * k + ph) + amp * 0.4 * Math.sin(u * k * 2.7)); g.quad(f.p(a, v0, d), f.p(b, v0, d), f.p(b, y(b), d), f.p(a, y(a), d)); } };
  hill(v0 + 2.9, 0.5, 0.22, 1, 1, 0.065); hill(v0 + 1.9, 0.45, 0.31, 3, 2, 0.07); hill(v0 + 0.85, 0.28, 0.4, 0.4, 0, 0.075);
  for (let u = u0 + 0.6; u < u1 - 0.4; u += 0.55 + r() * 1.5) { const w = 0.07 + r() * 0.15, lean = (r() - 0.5) * 0.5, foot = v0 + 0.25 + r() * 0.5, d = 0.08 + r() * 0.008, pale = r() < 0.55; g.use(PRINT[pale ? 0 : 3]!); g.quad(f.p(at(u - w), foot, d), f.p(at(u + w), foot, d), f.p(at(u + lean + w * 0.7), v1, d), f.p(at(u + lean - w * 0.7), v1, d)); g.use(PRINT[pale ? 3 : 1]!); for (let k = 0; k < 4; k++) { const t = 0.12 + r() * 0.8, v = foot + (v1 - foot) * t, x = u + lean * t - w * (0.9 - 0.3 * t), q = w * (0.6 + r() * 0.7); g.quad(f.p(at(x), v, d + 0.005), f.p(at(x + q), v + 0.03, d + 0.005), f.p(at(x + q), v + 0.09, d + 0.005), f.p(at(x), v + 0.11, d + 0.005)); } }
  g.use(DARK); const n = Math.round((u1 - u0) / 1.6); for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; slab(g, f, u - 0.035, v0, u + 0.035, v1, 0.05, 0.16, 'tb'); } slab(g, f, u0, v1 - 0.08, u1, v1 + 0.06, 0.05, 0.2, 'lr');
}

function build(hi: boolean): Geo {
  const g = new Geo();
  // the pond: clear below, print above, milky glass further south and high up
  const wing = F(454, -1107.4, 454, -1075.7), up = F(453.45, -1107.98, 453.45, -1075.7), west = F(458.45, -1075.7, 458.45, -1027.83), high = F(458, -1105.4, 458, -1075.7), box = F(458, -1105.4, 458, -1087.7);
  clear(g, hi, wing, 'imgPond', G, G, A); g.use(PLASTER); sheet(g, up, rect(0, A, up.len, B)); print(g, hi, up, 3.2, up.len - 0.3, A + 0.25, B - 0.3); if (hi) { milk(g, hi, up, 0, A + 0.1, 2.9, B); blades(g, wing, 0, wing.len, G, A, 0.12, 1.6); g.use(DARK); slab(g, up, 0, A, up.len, A + 0.2, 0, 0.12, 'lr'); slab(g, wing, 0, 0.05, wing.len, 0.35, 0, 0.06, 'lrb'); }
  g.use(hi ? PLASTER : M.concrete); g.cap(R(453.45, -1107.98, 453.45, -1075.7, 454, -1075.7, 454, -1107.98), A, false); milk(g, hi, F(453.45, -1075.7, 458.45, -1075.7), 0, G, 5, B);
  milk(g, hi, high, 0, B, high.len, D); milk(g, hi, box, 0, D, box.len, E); milk(g, hi, west, 0, 0.55, 3.2, 3.05); milk(g, hi, west, 7.4, 0.55, west.len, 3.05); milk(g, hi, west, 0, 3.05, west.len, D); g.use(BASE); sheet(g, west, rect(0, 0.05, west.len, 0.55), [], 0.06); g.use(hi ? hall('imgSouth') : GL.dim); sheet(g, west, rect(3.2, 0.55, 7.4, 3.05), [], 0, [0, -G]); if (hi) { g.use(L.frameWhite); for (let i = 0; i <= 8; i++) slab(g, west, 3.2 + i * 0.525 - 0.03, 0.55, 3.2 + i * 0.525 + 0.03, 3.05, 0, 0.09, 'tb'); }
  // Gould Street: two clear storeys between dark bands, the corner at Bond Street lifted off the ground
  const north = F(494.89, -1107.98, 453.45, -1107.98), nu = 494.89 - 458, east = F(494.88, -1025.02, 494.88, -1107.98), cu = 1054.94 - 1025.02, corner = 1090.5 - 1025.02;
  clear(g, hi, north, 'imgNorth1', 3.9, A, B, 0, north.len); clear(g, hi, north, 'imgNorth2', 8.5, B, C, 0, nu); clear(g, hi, east, 'imgEast1', 3.9, A, B); clear(g, hi, east, 'imgEast2', 8.5, B, C, cu, east.len);
  if (hi) {
    g.use(DARK); for (const [f, u1, v0, v1, u0] of [[north, north.len, A, 3.95, 0], [north, nu, B - 0.25, 8.55, 0], [north, nu, 12.1, C, 0], [north, north.len, B - 0.25, B + 0.1, nu], [east, east.len, A, 3.95, 0], [east, east.len, B - 0.25, 8.55, cu], [east, east.len, 12.1, C, cu], [east, cu, B - 0.25, B + 0.1, 0]] as const) slab(g, f, u0 + 0.02, v0 - 0.006, u1 - 0.02, v1 + 0.006, -0.02, 0.07);
    blades(g, north, 0, nu, A, C); blades(g, north, nu, north.len, A, B); blades(g, east, cu, east.len, A, C); blades(g, east, 0, cu, A, B);
    g.use(GREENISH); for (const [v0, v1] of [[3.95, B - 0.25], [8.55, 12.1]] as const) sheet(g, east, rect(47, v0, 53.2, v1), [], 0.012); g.use(PLASTER); for (const [v0, v1] of [[3.95, B - 0.25], [8.55, 12.1]] as const) { const a = east.p(47.2, v0, 0.018), b = east.p(53, v1, 0.018); beam(g, a, b, 0.012, 0.35, [0, 1, 0]); }
  }
  g.use(DARK); g.cap(R(489.17, -1107.98, 489.17, -1090.5, 494.88, -1090.5, 494.88, -1107.98), A, false); g.cap(R(489.1, -1028.6, 489.1, -1025.02, 494.88, -1025.02, 494.88, -1028.6), A, false);
  // ground floor along Bond Street, the hall set back under the corner, Gould Street
  const bond = F(494.88, -1028.6, 494.88, -1090.5), back = F(494.88, -1090.5, 489.17, -1090.5), door = F(489.17, -1090.5, 489.17, -1107.98), gould = F(489.17, -1107.98, 453.45, -1107.98);
  clear(g, hi, bond, 'imgBond', G, 0.45, A); clear(g, hi, back, 'imgBack', G, G, A); clear(g, hi, door, 'imgDoor', G, G, A); clear(g, hi, gould, 'imgGould', G, 0.45, A, 0, 26); g.use(hi ? BASE : M.concrete); sheet(g, gould, rect(26, 0.05, gould.len, A)); slab(g, bond, 0, 0.05, bond.len, 0.45, -0.02, 0.07, 'lrb'); slab(g, gould, 0, 0.05, 26, 0.45, -0.02, 0.07, 'lrb'); sheet(g, F(489.1, -1028.6, 494.88, -1028.6), rect(0, 0.05, 5.78, A)); sheet(g, F(489.06, -1025.02, 489.06, -1028.6), rect(0, 0.05, 3.58, A));
  if (hi) {
    blades(g, bond, 0, bond.len, 0.45, A, 0.16); blades(g, gould, 0, 26, 0.45, A, 0.12, 1.55); blades(g, door, 9.2, door.len, G, A, 0.1, 1.6); blades(g, back, 0, 5.7, G, A, 0.1, 1.42); leaves(g, door.sub(0, door.len, G + 0.01, 0.02), 1.2, 4.8, 2.5, 4, DARK, L.alu); leaves(g, door.sub(0, door.len, G + 0.01, 0.02), 5.4, 9, 2.5, 4, DARK, L.alu); g.use(DARK); slab(g, door, 0, 2.5, 9.2, 2.66, 0.01, 0.1, 'l');
    text(g, east, 'THE IMAGE CENTRE', corner + 1.2, 3.38, 0.36, { weight: 0.1, face: L.letterWhite, side: L.alu, depth: 0.03, d: 0.075 }); text(g, north, 'SCHOOL OF IMAGE ARTS', 1.4, 3.38, 0.36, { weight: 0.1, face: L.letterWhite, side: L.alu, depth: 0.03, d: 0.075 });
  }
  // milky glass above the storeys: the box on the roof, the walls behind the lower roof in the south
  milk(g, hi, F(489.15, -1087.7, 489.15, -1105.4), 0, C, 17.7, E); milk(g, hi, F(489.15, -1105.4, 458, -1105.4), 0, C, 31.15, E); milk(g, hi, F(458, -1087.7, 489.15, -1087.7), 0, D, 31.15, E); milk(g, hi, F(489.1, -1054.94, 489.1, -1087.7), 0, C, 32.76, D); milk(g, hi, F(489.06, -1025.02, 489.06, -1054.94), 0, B, 29.92, D); g.use(DARK); sheet(g, F(458, -1107.98, 458, -1105.4), rect(0, B, 2.58, C)); sheet(g, F(489.1, -1054.94, 494.88, -1054.94), rect(0, B, 5.78, C));
  const south = [F(458.45, -1027.83, 476.81, -1027.83), F(476.81, -1027.83, 476.81, -1023.66), F(476.81, -1023.66, 482.17, -1023.66), F(482.17, -1023.66, 482.17, -1025.02), F(482.17, -1025.02, 489.06, -1025.02)]; for (const [i, f] of south.entries()) { milk(g, hi, f, 0, i === 1 || i === 3 ? 0.55 : A, f.len, D); g.use(PLASTER); if (i !== 1 && i !== 3) sheet(g, f, rect(0, 0.05, f.len, A)); else sheet(g, f, rect(0, 0.05, f.len, 0.55)); }
  g.use(DARK); sheet(g, F(489.06, -1025.02, 494.88, -1025.02), rect(0, A, 5.82, B)); if (hi) { g.use(GL.dim); sheet(g, F(489.06, -1025.02, 494.88, -1025.02), rect(0.3, 3.95, 5.5, B - 0.3), [], 0.02); g.use(L.frameDark); slab(g, south[0]!, 6, G, 9.4, A - 0.2, 0.01, 0.06, 'b'); }
  // low rooms by the way to the pond
  const low = R(453.45, -1074.18, 449.2, -1074.16, 449.21, -1068.18, 447.86, -1068.18, 447.87, -1063.05, 453.58, -1063.06, 453.59, -1059.01, 458.47, -1059.02, 458.47, -1074.18); for (let i = 0; i < 6; i++) { const f = F(low[i * 2]! + OX, low[i * 2 + 1]! + OZ, low[i * 2 + 2]! + OX, low[i * 2 + 3]! + OZ); milk(g, hi, f, 0, 0.55, f.len, 3.06); g.use(BASE); sheet(g, f, rect(0, 0.05, f.len, 0.55), [], 0.04); }
  { const f = F(453.59, -1059.01, 458.47, -1059.02); milk(g, hi, f, 0, 0.55, f.len, 3.06); g.use(BASE); sheet(g, f, rect(0, 0.05, f.len, 0.55), [], 0.04); }
  // roofs
  g.use(M.concrete); g.cap(low, 3.06); g.cap(R(453.45, -1107.98, 453.45, -1075.7, 458.45, -1075.7, 458.45, -1107.98), B); g.cap(R(489.06, -1054.94, 489.06, -1025.02, 494.88, -1025.02, 494.88, -1054.94), B); g.cap(R(489.1, -1107.98, 489.1, -1054.94, 494.88, -1054.94, 494.88, -1107.98), C); g.cap(R(458, -1107.98, 458, -1105.4, 489.1, -1105.4, 489.1, -1107.98), C); g.cap(R(458.2, -1087.7, 458.45, -1027.83, 476.81, -1027.83, 476.81, -1023.66, 482.17, -1023.66, 482.17, -1025.02, 489.06, -1025.02, 489.1, -1087.7), D); g.cap(R(458, -1105.4, 458, -1087.7, 489.15, -1087.7, 489.15, -1105.4), E);
  if (hi) { g.use(L.panelGrey); for (const [x0, z0, x1, z1, h] of [[463, -1074, 471, -1062, 2.2], [474, -1078, 482, -1070, 1.8], [466, -1050, 480, -1042, 2.4]] as const) g.extrude(R(x0, z0, x0, z1, x1, z1, x1, z0), D, D + h, { top: true, bottom: false }); }
  return clean(g);
}

export const tmuImageCentre: LandmarkDef = {
  id: 'tmu-image', name: 'The Image Centre', blurb: 'Photography museum and School of Image Arts of Toronto Metropolitan University. After dark every pane of its milky glass walls glows in a colour of its own, and the pond in front doubles them.', x: OX, z: OZ, yaw: 0,
  clear: ([[476.6, -1051.6], [456.6, -1084.4], [491.9, -1040], [452.6, -1067.2], [471.4, -1102], [455.7, -1099.3], [492, -1098.9]] as const).map(([x, z]) => [x - 1.2, z - 1.2, x - 1.2, z + 1.2, x + 1.2, z + 1.2, x + 1.2, z - 1.2]), view: lookFrom(424, -1108, 462, -1086),
  build() {
    const lights: PropLight[] = ([[492, 3.1, -1104.5], [492, 3.1, -1099], [492, 3.1, -1093.5]] as const).map(([x, y, z]) => ({ pos: P(x, y, z), color: [1, 0.97, 0.9], intensity: 26, range: 8, dir: [0, -1, 0], cone: 1.4 }));
    return { geo: build(true), far: build(false), lights, solid: [[453.45, -1107.98, 453.45, -1074.18, 449.2, -1074.16, 449.21, -1068.18, 447.86, -1068.18, 447.87, -1063.05, 453.58, -1063.06, 453.59, -1059.01, 458.45, -1059.02, 458.45, -1027.83, 476.81, -1027.83, 476.81, -1023.66, 482.17, -1023.66, 482.17, -1025.02, 489.06, -1025.02, 489.06, -1028.6, 494.88, -1028.6, 494.88, -1090.5, 489.17, -1090.5, 489.17, -1107.98]] };
  },
};
