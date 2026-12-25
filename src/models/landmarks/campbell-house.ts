/**
 * Campbell House: the brick house that Chief Justice William Campbell built in 1822, moved up to Queen and University in one piece on
 * Good Friday 1972. Five bays, three of them under a pediment with an oval window, a half-round porch, and a garden behind iron railings.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { archivolt, arch, beam, boss, clean, doors, Face, hip, lookFrom, PROFILE, rect, reveal, ringOffset, sheet, shift, slab, sweep, TAU, text, window } from './kit.ts';
import { dentils, order, pediment } from './classic.ts';
import { plaque } from './dress.ts';
import { hall } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = -359.4, OZ = -571.25, R = (...r: number[]): number[] => shift(r, -OX, -OZ), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const BRICK = defineMaterial('lm.camp.brick', { color: [0.56, 0.4, 0.33], rough: 0.88, tex: 'brick_red' }), HEAD = defineMaterial('lm.camp.brick.arch', { color: [0.36, 0.17, 0.115], rough: 0.88 }), STONE = defineMaterial('lm.camp.stone', { color: [0.62, 0.59, 0.52], rough: 0.9, tex: 'limestone' });
const WHITE = defineMaterial('lm.camp.white', { color: [0.86, 0.85, 0.8], rough: 0.55 }), DOOR = defineMaterial('lm.camp.door', { color: [0.045, 0.075, 0.06], rough: 0.3, coat: 0.5 }), SHINGLE = defineMaterial('lm.camp.shingle', { color: [0.3, 0.285, 0.265], rough: 0.92, tex: 'roof_gravel' }), IRON = defineMaterial('lm.camp.iron', { color: [0.12, 0.125, 0.13], rough: 0.5, noSnow: true });
const LANTERN = defineMaterial('lm.camp.lantern', { color: [0.9, 0.85, 0.7], rough: 0.3, emissive: [1, 0.78, 0.5], emit: 8, channel: Emit.Night, noSnow: true });
const X0 = -367.8, X1 = -350.8, S = -571.25, N = -583.1, EAVES = 7.6, BAYS = [1.7, 5, 8.4, 11.8, 15.3], MID: V2 = [3.35, 13.45];

/** Twelve over twelve: sash, sill, and a flat arch of rubbed bricks. */
function sash(g: Geo, hi: boolean, f: Face, u: number, v: number, w: number, h: number, r: number): V2[] {
  const l = rect(u - w / 2, v, u + w / 2, v + h); window(g, f, l, { glass: litGlass(r), frame: WHITE, depth: 0.14, t: 0.07, mullions: 3, transoms: [0.17, 0.335, 0.5, 0.665, 0.83], bar: 0.024 }, BRICK, !hi); if (!hi) return l;
  g.use(WHITE); slab(g, f, u - w / 2 + 0.05, v + h / 2 - 0.035, u + w / 2 - 0.05, v + h / 2 + 0.035, -0.14, -0.08, 'lr'); g.use(STONE); slab(g, f, u - w / 2 - 0.1, v - 0.14, u + w / 2 + 0.1, v, 0, 0.09);
  g.use(HEAD); g.quad(f.p(u - w / 2, v + h, 0.008), f.p(u + w / 2, v + h, 0.008), f.p(u + w / 2 + 0.17, v + h + 0.33, 0.008), f.p(u - w / 2 - 0.17, v + h + 0.33, 0.008)); return l;
}
function build(hi: boolean): Geo {
  const g = new Geo(), rnd = rng(1822), front = F(X0, S, X1, S), um = 8.4;
  const wall = (f: Face, us: number[], skip = -1): void => { const hs: V2[][] = []; us.forEach((u, i) => { if (i !== skip) hs.push(sash(g, hi, f, u, 1.35, 1.12, 2.1, rnd())); hs.push(sash(g, hi, f, u, 5, 1.08, 1.75, rnd())); }); g.use(BRICK); sheet(g, f, rect(0, 0.1, f.len, EAVES), hs); };
  wall(F(X0, N, X0, S), [2.2, 6, 9.7]); wall(F(X1, S, X1, N), [2.2, 6, 9.7]); wall(F(X1, N, X0, N), [1.7, 5, 12, 15.3]);
  // the front stands out by a brick in the middle
  const mid = front.sub(MID[0], MID[1], 0, 0.14), left = front.sub(0, MID[0]), right = front.sub(MID[1], front.len), hs: V2[][] = [], m = um - MID[0];
  wall(left, [BAYS[0]!]); wall(right, [BAYS[4]! - MID[1]]); for (const u of [BAYS[1]!, BAYS[3]!]) hs.push(sash(g, hi, mid, u - MID[0], 1.35, 1.12, 2.1, rnd()), sash(g, hi, mid, u - MID[0], 5, 1.08, 1.75, rnd()));
  const up = rect(m - 0.95, 4.85, m + 0.95, 6.75), way = rect(m - 1.45, 0.75, m + 1.45, 3.9); hs.push(up, way); g.use(BRICK); sheet(g, mid, rect(0, 0.1, mid.len, EAVES), hs); for (const [u, s] of [[0, 1], [mid.len, -1]] as const) { const a = mid.p(u, 0.1), b = mid.p(u, 0.1, -0.14); if (s > 0) g.quad(b, a, [a[0], EAVES, a[2]], [b[0], EAVES, b[2]]); else g.quad(a, b, [b[0], EAVES, b[2]], [a[0], EAVES, a[2]]); }
  // window over the porch with side lights; door with side lights under a flat fan
  g.use(WHITE); reveal(g, mid, up, 0, -0.14); window(g, mid, rect(m - 0.5, 4.95, m + 0.5, 6.7), { glass: GL.warm, frame: WHITE, depth: 0.12, t: 0.06, mullions: 3, transoms: [0.17, 0.335, 0.5, 0.665, 0.83], bar: 0.024 }, WHITE, !hi); for (const s of [-1, 1]) { g.use(GL.warm); slab(g, mid, m + s * 0.72 - 0.13, 5, m + s * 0.72 + 0.13, 6.65, -0.15, -0.11, 'lrtb'); } g.use(WHITE); sheet(g, mid, up, [rect(m - 0.5, 4.95, m + 0.5, 6.7), rect(m - 0.85, 5, m - 0.59, 6.65), rect(m + 0.59, 5, m + 0.85, 6.65)], -0.1);
  g.use(WHITE); reveal(g, mid, way, 0, -0.3); const fan = arch(m - 1.3, 2.98, m + 1.3, 3.02, 0.72, 12), pane = (a: number, b: number): V2[] => rect(a, 1.55, b, 2.86); sheet(g, mid, way, [fan, rect(m - 0.62, 0.8, m + 0.62, 2.86), pane(m - 1.18, m - 0.8), pane(m + 0.8, m + 1.18)], -0.2);
  for (const l of [fan, pane(m - 1.18, m - 0.8), pane(m + 0.8, m + 1.18), rect(m - 0.62, 0.8, m + 0.62, 2.86)]) reveal(g, mid, l, -0.2, -0.29); g.use(GL.lobby); sheet(g, mid, fan, [], -0.24); for (const s of [-1, 1]) sheet(g, mid, pane(m + s * 0.99 - 0.19, m + s * 0.99 + 0.19), [], -0.24); g.use(DOOR); sheet(g, mid, rect(m - 0.62, 0.8, m + 0.62, 2.86), [], -0.28); doors(g, mid.sub(0, mid.len, 0.78, -0.27), m - 0.6, m + 0.6, 2.08, 1, { frame: DOOR, glass: DOOR, pull: L.brass, rail: 0.13, panel: 0.75 });
  if (hi) { g.use(WHITE); for (let i = 1; i < 8; i++) { const a = Math.PI * (i / 8), c = mid.p(m, 3, -0.215), e = mid.p(m + Math.cos(a) * 1.24, 3 + Math.sin(a) * 0.68, -0.215); beam(g, c, e, 0.022, 0.022, [0, 1, 0], false); } archivolt(g, mid, m, 3, 0.34, 0.03, -0.205, 8); g.use(DOOR); for (const u of [m - 0.29, m + 0.29]) for (const v of [1.8, 2.3]) boss(g, mid.sub(0, mid.len, 0, -0.225), rect(u - 0.2, v, u + 0.2, v + 0.42), 0, 0.02); }
  // stone foot, string course, cornice with little brackets
  const body = R(X0, N, X0, S, X1, S, X1, N); g.use(STONE); sweep(g, body, true, PROFILE.plinth(0.09, 0.62), 0.1); slab(g, mid, 0, 0.1, m - 2.2, 0.7, 0, 0.08, 'b'); slab(g, mid, m + 2.2, 0.1, mid.len, 0.7, 0, 0.08, 'b'); if (hi) for (const f of [left, mid, right]) { g.use(STONE); slab(g, f, 0, 4.28, f.len, 4.42, 0, 0.035); }
  const eaves = R(X0, N, X0, S, X0 + MID[0], S, X0 + MID[0], S + 0.14, X0 + MID[1], S + 0.14, X0 + MID[1], S, X1, S, X1, N); g.use(WHITE); sweep(g, eaves, true, hi ? PROFILE.cornice(0.42, 0.5) : PROFILE.course(0.4, 0.5), EAVES - 0.08); if (hi) for (const f of [left, mid, right, F(X1, S, X1, N), F(X0, N, X0, S)]) dentils(g, f, 0.1, f.len - 0.1, EAVES - 0.02, 0.12, 0.2, 0.34);
  // roof, pediment with the oval window, chimneys at both ends
  g.use(SHINGLE); hip(g, X0 - OX - 0.46, N - OZ - 0.46, X1 - OX + 0.46, S - OZ + 0.46, EAVES + 0.44, 3.1); pediment(g, mid, 0, mid.len, EAVES + 0.42, 2.35, 5, { stone: WHITE, field: BRICK, roof: SHINGLE }, { lo: !hi, t: 0.32, proj: 0.42 });
  const oval = Array.from({ length: hi ? 20 : 8 }, (_, i): V2 => { const a = (i / (hi ? 20 : 8)) * TAU; return [m + Math.cos(a) * 0.82, EAVES + 1.32 + Math.sin(a) * 0.5]; }); g.use(WHITE); boss(g, mid, oval.map(([u, v]): V2 => [m + (u - m) * 1.2, EAVES + 1.32 + (v - EAVES - 1.32) * 1.28]), -0.12, -0.04, [oval]); g.use(GL.dim); sheet(g, mid, oval, [], -0.1); if (hi) { g.use(WHITE); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI, p = (s: number): V3 => mid.p(m + s * Math.cos(a) * 0.82, EAVES + 1.32 + s * Math.sin(a) * 0.5, -0.09); beam(g, p(-1), p(1), 0.025, 0.02, [0, 1, 0], false); } }
  for (const x of [-366.7, -351.9]) for (const z of [-574.4, -579.9]) { const p: V3 = [x - OX, 0, z - OZ]; g.use(BRICK); g.box(p[0], 10.1, p[2], 0.75, 5, 1.7, 'y'); g.box(p[0], 12.72, p[2], 0.95, 0.24, 1.9); g.use(STONE); g.box(p[0], 12.89, p[2], 0.8, 0.1, 1.75); if (hi) for (const s of [-0.45, 0.45]) { g.use(HEAD); g.lathe(p[0], p[2] + s, [[0.15, 12.94], [0.17, 13.35], [0.12, 13.35]], 7); } }
  // kitchen wing at the back
  const kx = -361.2, ky = -356.8, kz = -586.4; g.use(BRICK); for (const f of [F(kx, kz, kx, N), F(ky, N, ky, kz)]) sheet(g, f, rect(0, 0.1, f.len, 3.4)); const kf = F(ky, kz, kx, kz), kd = rect(1.65, 0.15, 2.7, 2.35); g.use(BRICK); sheet(g, kf, rect(0, 0.1, kf.len, 3.4), [kd]); g.use(WHITE); reveal(g, kf, kd, 0, -0.18, true); doors(g, kf.sub(0, kf.len, 0.15, -0.15), 1.68, 2.67, 2.17, 1, { frame: DOOR, glass: GL.lobby, pull: L.brass, rail: 0.1, panel: 0.6 }); sweep(g, R(ky, N, ky, kz, kx, kz, kx, N), false, PROFILE.course(0.2, 0.2), 3.35); g.use(SHINGLE); const e = 0.24, a = R(kx - e, kz - e, ky + e, kz - e, ky + e, N, kx - e, N); g.quad([a[2]!, 3.55, a[3]!], [a[0]!, 3.55, a[1]!], [a[6]!, 4.75, a[7]!], [a[4]!, 4.75, a[5]!]); for (const [x, s] of [[a[0]!, -1], [a[2]!, 1]] as const) { const p: V3 = [x, 3.55, a[1]!], q: V3 = [x, 3.55, a[5]!], r: V3 = [x, 4.75, a[5]!]; if (s > 0) g.face3(q, p, r); else g.face3(p, q, r); }
  porch(g, hi); garden(g, hi); return clean(g);
}

/** Half-round porch: four slim columns on a curved step. */
function porch(g: Geo, hi: boolean): void {
  const n = hi ? 16 : 6, half = (r: number, z = 0.14): number[] => { const o: number[] = []; for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n); o.push(Math.cos(a) * r, z + Math.sin(a) * r * 0.86); } return o; };
  g.use(STONE); for (let i = 0; i < 4; i++) g.extrude(half(2.15 + (3 - i) * 0.31), 0.1 + i * 0.16, 0.26 + i * 0.16, { bottom: false });
  for (const t of [0.06, 0.34, 0.66, 0.94]) { const a = Math.PI * (1 - t); g.use(WHITE); order(g, Math.cos(a) * 1.86, 0.14 + Math.sin(a) * 1.86 * 0.86, 0.74, 3.7, 0.135, { lo: !hi, cap: 'ionic', flutes: 0 }); }
  g.use(WHITE); const ring = half(1.98); sweep(g, ring, false, hi ? [[0, 3.7], [0.02, 3.7], [0.02, 3.98], [0.06, 4], [0.06, 4.06], [0.2, 4.12], [0.2, 4.2], [0.26, 4.26], [-0.1, 4.3]] : [[0, 3.7], [0.2, 4.26], [-0.1, 4.3]]); g.cap(ring, 3.7, false); g.use(SHINGLE); g.cap(half(2.05), 4.28);
  if (!hi) return; g.use(IRON); beam(g, [0, 3.7, 0.95], [0, 3.34, 0.95], 0.015, 0.015, [1, 0, 0], false); g.lathe(0, 0.95, [[0.02, 3.36], [0.13, 3.28], [0.13, 3.25]], 6); g.lathe(0, 0.95, [[0.1, 2.93], [0.02, 2.88]], 6); g.use(LANTERN); g.lathe(0, 0.95, [[0.095, 2.93], [0.12, 3.25]], 6);
}

/** Railings on a low stone wall along Queen Street and University Avenue; gates for the garden path and for the yard. */
const FENCE: number[][] = [[-377.4, -580.4, -377.2, -550.6, -360.45, -550.6], [-358.25, -550.6, -338.85, -550.6, -338.9, -595.5, -345.6, -595.45], [-347.9, -595.45, -357.8, -595.35], [-360, -595.3, -377.1, -595.3]];
function garden(g: Geo, hi: boolean): void {
  for (const r of FENCE) {
    const l = R(...r); g.use(STONE); sweep(g, l, false, [[0.14, 0.08], [0.14, 0.44], [0.17, 0.44], [0.17, 0.52], [-0.17, 0.52], [-0.17, 0.44], [-0.14, 0.44], [-0.14, 0.08]]); g.use(IRON); if (!hi) { sweep(g, l, false, [[0.015, 1.42], [0.015, 1.46], [-0.015, 1.46], [-0.015, 1.42]], 0, false); continue; }
    let s = 0; for (let i = 0; i + 3 < l.length; i += 2) { const f = Face.from(l[i]!, l[i + 1]!, l[i + 2]!, l[i + 3]!, 0.52), k = 1.45; g.use(hall('ironFence')); for (const q of [f, f.back()]) { const a = (q === f ? s : -s - f.len) * k; g.quad(q.p(0, 0), q.p(f.len, 0), q.p(f.len, 1.58 / k), q.p(0, 1.58 / k), [[a, 0], [a + f.len * k, 0], [a + f.len * k, 1.58], [a, 1.58]]); } s += f.len; g.use(IRON); const n = Math.max(1, Math.round(f.len / 3.4)); for (let j = i ? 1 : 0; j <= n; j++) { const c = f.p((j / n) * f.len, 0); g.box(c[0], 1.05, c[2], 0.06, 1.06, 0.06, 'y'); g.lathe(c[0], c[2], [[0.055, 1.58], [0.07, 1.64], [0.012, 1.76]], 5); } }
  }
  // piers at the gate on Queen Street, leaves standing open, the museum's board beside it
  for (const x of [-360.45, -358.25]) { const p = R(x, -550.6); g.use(BRICK); g.box(p[0]!, 1.1, p[1]!, 0.5, 1.95, 0.5, 'y'); g.use(STONE); g.box(p[0]!, 2.13, p[1]!, 0.62, 0.12, 0.62); g.use(LANTERN); g.lathe(p[0]!, p[1]!, [[0.07, 2.24], [0.12, 2.52]], 6); g.use(IRON); g.lathe(p[0]!, p[1]!, [[0.1, 2.19], [0.08, 2.24]], 6); g.lathe(p[0]!, p[1]!, [[0.15, 2.52], [0.02, 2.66]], 6); }
  if (!hi) return; for (const f of [F(-360.2, -550.75, -360.05, -551.75), F(-358.65, -551.75, -358.5, -550.75)]) { g.use(hall('ironFence')); for (const q of [f, f.back()]) g.quad(q.p(0, 0.2), q.p(f.len, 0.2), q.p(f.len, 1.6), q.p(0, 1.6), [[0, 0], [f.len * 1.13, 0], [f.len * 1.13, 1.58], [0, 1.58]]); }
  const b = F(-364.9, -551.35, -362.7, -551.35); g.use(L.frameDark); for (const u of [0.06, b.len - 0.06]) { const p = b.p(u, 0, -0.05); g.box(p[0], 1.05, p[2], 0.07, 2, 0.07, 'y'); } slab(g, b, 0, 1.1, b.len, 2, -0.08, 0, 'tblr'); boss(g, b, rect(0, 1.1, b.len, 2), -0.08, 0); const bb = b.back(-0.08); boss(g, bb, rect(0, 1.1, b.len, 2), -0.002, 0.002); for (const [t, v, h] of [['CAMPBELL HOUSE', 1.68, 0.15], ['MUSEUM', 1.43, 0.15], ['BUILT 1822', 1.2, 0.09]] as const) text(g, b, t, b.len / 2, v, h, { center: true, weight: 0.13, track: 0.16, d: 0.006, face: L.panelWhite, sx: 0.8 });
  // blue heritage plaque towards University Avenue
  plaque(g, Face.from(-339.35 - OX, -571.2 - OZ, -339.35 - OX, -572.1 - OZ), ['SIR WILLIAM', 'CAMPBELL', '1758-1834']);
}
const strips = (r: number[], w = 0.2): number[][] => { const o: number[][] = []; for (let i = 0; i + 3 < r.length; i += 2) { const [a, b, c, d] = [r[i]!, r[i + 1]!, r[i + 2]!, r[i + 3]!], l = Math.hypot(c - a, d - b), nx = (-(d - b) / l) * w, nz = ((c - a) / l) * w; o.push([a - nx, b - nz, c - nx, d - nz, c + nx, d + nz, a + nx, b + nz]); } return o; };

export const campbellHouse: LandmarkDef = {
  id: 'campbell-house', name: 'Campbell House Museum', blurb: 'The oldest house from the original town site of York, built in 1822 for Chief Justice William Campbell. In 1972 it was rolled here in one piece from Adelaide Street, a kilometre and a half away.', x: OX, z: OZ, yaw: 0,
  clear: [[-369, -588, -369, -568, -349, -568, -349, -588]], view: lookFrom(-355.5, -553.5, -359.6, -571),
  build: () => ({
    geo: build(true), far: build(false),
    lights: [{ pos: [0, 3.05, 0.95], color: [1, 0.78, 0.5], intensity: 12, range: 9 }, { pos: [-5.6, 0.3, 4.4], color: [1, 0.85, 0.64], intensity: 60, range: 15, dir: [0.05, 0.74, -0.67], cone: 1.0 }, { pos: [5.6, 0.3, 4.4], color: [1, 0.85, 0.64], intensity: 60, range: 15, dir: [-0.05, 0.74, -0.67], cone: 1.0 }, { pos: [0, 2.6, 20.6], color: [1, 0.78, 0.5], intensity: 9, range: 8 }],
    solid: [ringOffset([X0, N, X0, S, X1, S, X1, N], 0.1), [-356.7, -583, -356.7, -586.5, -361.3, -586.5, -361.3, -583], [-362.5, -571.2, -361.9, -569.4, -360.4, -568.5, -358.4, -568.5, -356.9, -569.4, -356.3, -571.2], ...FENCE.flatMap((r) => strips(r))],
  }),
};
