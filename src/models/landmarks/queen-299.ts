/**
 * 299 Queen Street West, the Wesley Building of 1913–15 (Burke, Horwood and White): printing house of the Methodists, later the Ryerson Press, then home of
 * Citytv and MuchMusic, today of Bell Media. White glazed terracotta in the Gothic manner towards Queen, John and Richmond, with readers and scribes sitting
 * along the second band; plain brick towards the yard, where a news truck has been bursting out of the east wall since the television years.
 * The low wing on Richmond Street stays a building of the city.
 */
import { Geo, m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M, materialTable } from '../../core/materials.ts';
import { van } from '../vehicles/van.ts';
import { voussoirs } from './classic.ts';
import { steelDoor } from './door-kit.ts';
import { arch, beam, boss, clean, Face, lerp, lookFrom, rect, reveal, sheet, shift, slab, sweep, TAU, text } from './kit.ts';
import { GL, L, litGlass } from './mats.ts';
import { block, DARK, GLOW, leaves, pane, ROOF, row, STEEL, type Strip } from './playhouse.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -657, OZ = -494.5, R = (...r: number[]): number[] => shift(r, -OX, -OZ), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const TERRA = defineMaterial('lm.qw.terra', { color: [0.83, 0.81, 0.745], rough: 0.36 }), SHADE = defineMaterial('lm.qw.shade', { color: [0.6, 0.575, 0.505], rough: 0.5 }), PLINTH = defineMaterial('lm.qw.plinth', { color: [0.42, 0.41, 0.39], rough: 0.7, tex: 'granite' });
const BRICK = defineMaterial('lm.qw.brick', { color: [0.84, 0.8, 0.72], rough: 0.92, tex: 'brick_buff' }), SEAM = defineMaterial('lm.qw.seam', { color: [0.46, 0.42, 0.35], rough: 0.95 }), RAW = defineMaterial('lm.qw.raw', { color: [0.52, 0.26, 0.18], rough: 0.95 }), HOLE = defineMaterial('lm.qw.hole', { color: [0.035, 0.03, 0.028], rough: 0.95 });
const VAN = defineMaterial('lm.qw.van', { color: [0.86, 0.86, 0.85], rough: 0.28 }), HEAD = defineMaterial('lm.qw.head', { color: [0.9, 0.9, 0.86], rough: 0.2, emissive: [1, 0.93, 0.8], emit: 9, channel: Emit.Night, noSnow: true }), BLUE = defineMaterial('lm.qw.blue', { color: [0.03, 0.12, 0.42], rough: 0.35 }), RED = defineMaterial('lm.qw.red', { color: [0.66, 0.04, 0.05], rough: 0.35 });

/** Outline (world), then the three fronts of terracotta and the wall with the truck. */
const RING = [-677.25, -528, -677.3, -461.1, -648.3, -461.1, -648.3, -480.8, -642.5, -480.8, -642.5, -491.3, -656.4, -491.4, -656.4, -497.1, -653.8, -497.1, -653.8, -514.5, -636.6, -514.4, -636.6, -527.95];
const NORTH = F(-636.6, -527.95, -677.25, -528), WEST = F(-677.25, -528, -677.3, -461.1), SOUTH = F(-677.3, -461.1, -648.3, -461.1), EAST = F(-636.6, -514.4, -636.6, -527.95), FRONTS = [NORTH, WEST, SOUTH] as const;
/** Half widths of corner and inner piers, depth of wall and glass, sills of the upper storeys and height of their windows. */
const CP = 1.7, IP = 0.575, DW = -0.32, DG = -0.62, SILL = [6.3, 10.3, 14.1, 17.9], WH = 2.65, RISE = 0.62, BAYS = [7, 11, 5];
/** Openings between the piers. */
const opens = (f: Face, n: number): [number, number][] => { const o = (f.len - 2 * CP - (n - 1) * IP * 2) / n; return Array.from({ length: n }, (_, i): [number, number] => { const a = CP + i * (o + IP * 2); return [a, a + o]; }); };
const quatrefoil = (u: number, v: number, r: number): V2[] => Array.from({ length: 16 }, (_, i): V2 => { const k = (i >> 2) * (TAU / 4), a = k + ([-1.36, -0.46, 0.46, 1.36] as const)[i & 3]!; return [u + (Math.cos(k) * 0.52 + Math.cos(a) * 0.48) * r, v + (Math.sin(k) * 0.52 + Math.sin(a) * 0.48) * r]; });
/** Height of a flat arch of this span over the point u. */
const crown = (a: number, b: number, vs: number, rise: number, u: number): number => { const w = (b - a) / 2, R = (w * w + rise * rise) / (2 * rise); return vs + rise - R + Math.sqrt(Math.max(R * R - (u - (a + b) / 2) ** 2, 0)); };

/** Somebody in a cloak on a corbel, bent over a book, or a tablet and a quill. Panel space, the seat at y = 0. */
function sitter(scribe: boolean): Geo {
  const g = new Geo(); g.use(TERRA); g.quad([-0.34, -0.06, 0.5], [0.34, -0.06, 0.5], [0.34, 0.03, 0.5], [-0.34, 0.03, 0.5]); g.quad([-0.34, 0.03, 0.5], [0.34, 0.03, 0.5], [0.34, 0.03, 0], [-0.34, 0.03, 0]); g.quad([-0.1, -0.5, 0.02], [0.1, -0.5, 0.02], [0.34, -0.06, 0.5], [-0.34, -0.06, 0.5]); for (const s of [-1, 1]) { const a: V3 = [s * 0.34, -0.06, 0.5], b: V3 = [s * 0.34, 0.03, 0.5], c: V3 = [s * 0.34, 0.03, 0], d: V3 = [s * 0.34, -0.06, 0], e: V3 = [s * 0.1, -0.5, 0.02]; if (s > 0) { g.quad(a, d, c, b); g.face3(a, e, d); } else { g.quad(d, a, b, c); g.face3(d, e, a); } }
  g.ellipsoid([0, 0.36, 0.14], [0.25, 0.38, 0.19], 7, 4); g.ellipsoid([0, 0.17, 0.3], [0.27, 0.17, 0.19], 7, 3); g.ellipsoid([0, 0.8, 0.2], [0.115, 0.14, 0.125], 6, 4); g.ellipsoid([0, 0.84, 0.14], [0.155, 0.16, 0.12], 6, 3);
  const p = new Geo(); p.use(SHADE); p.box(0, 0, 0, 0.34, 0.035, 0.24); g.append(p, m4.mul(m4.translate(scribe ? 0.05 : 0, 0.44, 0.39), m4.rotX(scribe ? 0.35 : 0.85))); if (scribe) { g.use(TERRA); beam(g, [0.2, 0.56, 0.24], [0.06, 0.48, 0.42], 0.07, 0.07, [0, 1, 0], false); beam(g, [0.05, 0.46, 0.42], [0.14, 0.7, 0.46], 0.02, 0.05); } return g;
}

/** Free-standing post on a wall line with a pyramid on top. */
function post(g: Geo, f: Face, u: number, w: number, d0: number, d1: number, y0: number, y1: number, tip: number): void {
  const q = [f.p(u - w, 0, d1), f.p(u + w, 0, d1), f.p(u + w, 0, d0), f.p(u - w, 0, d0)], top = f.p(u, tip, (d0 + d1) / 2); g.extrude(q.flatMap((p) => [p[0], p[2]]), y0, y1, { top: false, bottom: false }); q.forEach((a, i) => { const b = q[(i + 1) % 4]!; g.face3([a[0], y1, a[2]], [b[0], y1, b[2]], top); });
}

/** One front: piers, wide windows with stone mullions, tracery panels, seated figures, pierced parapet. `door` = bay with the entrance. */
function front(g: Geo, hi: boolean, f: Face, n: number, seed: number, door: number, look: 'muchQueen' | 'muchJohn' | null, sit: Geo[]): void {
  const rnd = rng(seed), bays = opens(f, n), top = 22.35;
  if (!hi) { g.use(TERRA); sheet(g, f, rect(0, 0.1, f.len, 23.8)); for (const [a, b] of bays) { g.use(GL.dark); g.quad(f.p(a, 6.3, 0.02), f.p(b, 6.3, 0.02), f.p(b, 20.9, 0.02), f.p(a, 20.9, 0.02)); g.use(GL.warm); g.quad(f.p(a, 0.8, 0.02), f.p(b, 0.8, 0.02), f.p(b, 4.8, 0.02), f.p(a, 4.8, 0.02)); g.use(TERRA); for (const v of [SILL[1]!, SILL[2]!, SILL[3]!]) g.quad(f.p(a, v - 1.15, 0.05), f.p(b, v - 1.15, 0.05), f.p(b, v, 0.05), f.p(a, v, 0.05)); } return; }
  const holes = bays.flatMap(([a, b], i) => [...(i === door ? [] : [rect(a, 0.78, b, 4.85)]), ...SILL.map((v, k) => (k < 3 ? rect(a, v, b, v + WH) : arch(a, v, b, v + WH - 0.1, RISE, 8)))]); g.use(TERRA); sheet(g, f, rect(0, 0.1, f.len, top), door < 0 ? holes : [...holes, rect(bays[door]![0], 0.1, bays[door]![1], 4.85)], DW); for (const h of holes) reveal(g, f, h, DW, DG);
  bays.forEach(([a, b], i) => {
    const w = b - a, m = [a + w / 3, a + (2 * w) / 3];
    SILL.forEach((v, k) => {
      for (let q = 0; q < 3; q++) { g.use(litGlass(rnd())); const p = lerp(a, b, q / 3), e = lerp(a, b, (q + 1) / 3), h = v + WH; if (k < 3) g.quad(f.p(p, v, DG), f.p(e, v, DG), f.p(e, h, DG), f.p(p, h, DG)); else sheet(g, f, [[p, v], [e, v], ...[0, 1, 2, 3].map((j): V2 => { const u = lerp(e, p, j / 3); return [u, crown(a, b, v + WH - 0.1, RISE, u)]; })], [], DG); }
      g.use(DARK); for (const [t, s] of [[0.36, 0.022], [0.69, 0.035]] as const) { const y = v + WH * t; g.quad(f.p(a, y - s, DG + 0.05), f.p(b, y - s, DG + 0.05), f.p(b, y + s, DG + 0.05), f.p(a, y + s, DG + 0.05)); } for (let q = 0; q < 6; q++) { if (q % 2 === 0) continue; const u = lerp(a, b, q / 6); g.quad(f.p(u - 0.02, v, DG + 0.045), f.p(u + 0.02, v, DG + 0.045), f.p(u + 0.02, v + WH, DG + 0.045), f.p(u - 0.02, v + WH, DG + 0.045)); }
    });
    // stone mullions, the upper ones in one piece from the second band to the arch
    g.use(TERRA); for (const u of m) { slab(g, f, u - 0.12, 6.2, u + 0.12, 9.05, DG, DW + 0.08, 'tb'); slab(g, f, u - 0.12, 10.15, u + 0.12, SILL[3]! + WH + RISE * 0.86, DG, DW + 0.12, 'tb'); }
    // tracery between the storeys, sills
    for (const v of [SILL[2]!, SILL[3]!]) { g.use(TERRA); slab(g, f, a, v - 0.13, b, v, DW, DW + 0.17, 'lr'); g.use(SHADE); for (let q = 0; q < 3; q++) sheet(g, f, quatrefoil(lerp(a, b, (q + 0.5) / 3), v - 0.64, 0.42), [], DW + 0.008); } g.use(TERRA); slab(g, f, a, SILL[0]! - 0.12, b, SILL[0]!, DW, DW + 0.15, 'lr');
    // lancets in the parapet, a gable in the middle of it
    g.use(SHADE); for (let q = 0; q < 6; q++) { const u = lerp(a, b, (q + 0.5) / 6); sheet(g, f, arch(u - 0.2, 22.62, u + 0.2, 23.2, 0.3, 4), [], -0.092); } const c = (a + b) / 2, gable: V2[] = [[c - 1.05, 23.8], [c + 1.05, 23.8], [c + 0.8, 24.18], [c, 24.72], [c - 0.8, 24.18]]; g.use(TERRA); boss(g, f, gable, -0.4, 0.02); sheet(g, f.back(-0.4), gable.map(([u, v]): V2 => [f.len - u, v]).reverse()); g.use(SHADE); sheet(g, f, quatrefoil(c, 24.12, 0.24), [], 0.028);
    if (i === door) return;
    // ground floor: glass from the plinth up, bronze posts and transom
    g.use(PLINTH); slab(g, f, a, 0.1, b, 0.72, DW, DW + 0.16, 'lrb'); g.use(TERRA); slab(g, f, a, 0.72, b, 0.86, DW - 0.02, DW + 0.2, 'lr'); if (look) pane(g, f.sub(0, f.len, 0, DG), look, a, 0.78, b, 4.85); else { g.use(GL.dark); sheet(g, f, rect(a, 0.78, b, 4.85), [], DG); } g.use(L.bronze); for (const u of [a + 0.05, ...m, b - 0.05]) slab(g, f, u - 0.05, 0.78, u + 0.05, 4.85, DG, DG + 0.12, 'tb'); for (const v of [3.55, 4.78, 0.92]) slab(g, f, a, v - 0.05, b, v + 0.05, DG, DG + 0.1, 'lr');
  });
  // piers with their ribs, a round shield with an open book at the foot, somebody reading or writing on every second band, a pinnacle
  const at: [number, number][] = [[CP / 2, CP / 2], ...bays.slice(1).map(([a]): [number, number] => [a - IP, IP]), [f.len - CP / 2, CP / 2]];
  at.forEach(([u, w], i) => {
    const l = i === 0 ? 'l' : '', r = i === at.length - 1 ? 'r' : ''; g.use(TERRA); slab(g, f, u - w, 0.1, u + w, top, DW, 0, `tb${l}${r}`); g.use(PLINTH); slab(g, f, u - w - (l ? 0 : 0.05), 0.1, u + w + (r ? 0 : 0.05), 0.72, DW, 0.07, 'b'); g.use(TERRA); for (const s of [-0.62, 0, 0.62]) { const h = s ? 0.085 : 0.12, c = u + s * w; slab(g, f, c - h, 10.15, c + h, 21.5, 0, s ? 0.09 : 0.14, 'tb'); if (s) slab(g, f, c - h, 0.72, c + h, 5.2, 0, 0.07, 'tb'); }
    const disc = Array.from({ length: 12 }, (_, k): V2 => [u + Math.cos((k / 12) * TAU) * 0.3, 4.2 + Math.sin((k / 12) * TAU) * 0.3]); boss(g, f, disc, 0, 0.1); g.use(SHADE); for (const s of [-1, 1]) g.quad(...((s < 0 ? [[u - 0.2, 4.09], [u - 0.012, 4.05], [u - 0.012, 4.3], [u - 0.2, 4.34]] : [[u + 0.012, 4.05], [u + 0.2, 4.09], [u + 0.2, 4.34], [u + 0.012, 4.3]]).map(([p, v]) => f.p(p!, v!, 0.108)) as [V3, V3, V3, V3])); for (const [p, v] of [[-0.13, 21.02], [0.13, 21.02], [0, 21.24]] as const) sheet(g, f, Array.from({ length: 8 }, (_, k): V2 => [u + w * 0.31 * Math.sign(p) + Math.cos((k / 8) * TAU) * 0.1, v + Math.sin((k / 8) * TAU) * 0.1]), [], 0.006);
    g.append(sit[i % 2]!, f.m(u, 9.1, 0.16)); g.use(TERRA); post(g, f, u, w * 0.86, -0.5, 0.12, 22.3, 24.5, i === 0 || i === at.length - 1 ? 26.1 : 25.5);
  });
  if (door < 0) return;
  // entrance: a front of its own with a flattened arch, glass doors, the address
  const [a, b] = bays[door]!, c = (a + b) / 2, P = arch(a + 0.42, 0.1, b - 0.42, 3.05, 0.95, 10); g.use(TERRA); boss(g, f, rect(a - 0.35, 0.1, b + 0.35, 5.2), DW, 0.3, [P]); reveal(g, f, P, DW, -1.1, true); voussoirs(g, f, c, (b - a) / 2 - 0.42, 3.05, 4.3, 9, SHADE, 0.42, 0.028, 0.31); text(g, f, '299 QUEEN STREET WEST', c, 4.62, 0.24, { center: true, face: L.bronze, d: 0.31, weight: 0.15 });
  pane(g, f.sub(0, f.len, 0, -1.1), 'muchQueen', a + 0.42, 0.15, b - 0.42, 4.05); leaves(g, f, c - 1.62, 3, { w: 1.08, h: 2.5, mat: L.bronze, d: -1.1 }); g.use(PLINTH); g.quad(f.p(a + 0.42, 0.16, 0.3), f.p(b - 0.42, 0.16, 0.3), f.p(b - 0.42, 0.16, -1.1), f.p(a + 0.42, 0.16, -1.1));
}

/** The news truck: the front half of a van, nose down, in a hole with broken edges. */
function truck(g: Geo, hi: boolean): void {
  const f = EAST, uc = 7.7, vc = 6.25, rnd = rng(299), hole: V2[] = Array.from({ length: 22 }, (_, i): V2 => { const a = (i / 22) * TAU, k = 0.9 + 0.2 * rnd() + (i % 2 ? 0.1 : -0.04); return [uc + Math.cos(a) * 1.34 * k, vc + Math.sin(a) * 1.66 * k]; }), CUT = hi ? 1.75 : 1.1; g.use(BRICK);
  if (hi) { sheet(g, f, rect(0, 0.1, f.len, 23.2), [hole, ...WINDOWS.map(([a, b, c, d]) => rect(a, b, c, d))]); g.use(RAW); reveal(g, f, hole, 0, -0.42); g.use(HOLE); reveal(g, f, hole, -0.42, -1.05); sheet(g, f, hole, [], -1.05); } else sheet(g, f, rect(0, 0.1, f.len, 23.2));
  const src = van(hi ? 1 : 2), T = materialTable(), p = new Geo(), map = new Map<number, number>(); const paint = (m: number): number => { let k = map.get(m); if (k === undefined) { const n = T[m]!.name; k = n === 'vehicle.paint' ? VAN : n === 'glass' ? GL.dark : n === 'vehicle.lamp.head' ? HEAD : n === 'vehicle.alloy' || n === 'vehicle.lamp.housing' ? STEEL : n === 'rubber' ? M.rubber : HOLE; map.set(m, k); } return k; };
  for (let i = 0; i < src.idx.length; i += 3) { const v = [src.idx[i]!, src.idx[i + 1]!, src.idx[i + 2]!]; if (Math.min(...v.map((k) => src.pos[k * 3 + 2]!)) > CUT || T[src.mat[v[0]!]!]!.name.startsWith('vehicle.cargo')) continue; p.use(paint(src.mat[v[0]!]!)); const q = v.map((k) => p.v([src.pos[k * 3]!, src.pos[k * 3 + 1]!, src.pos[k * 3 + 2]!], [src.nrm[k * 3]!, src.nrm[k * 3 + 1]!, src.nrm[k * 3 + 2]!])); p.tri(q[0]!, q[1]!, q[2]!); }
  if (hi) for (const s of [1, -1]) { // livery on both sides, a dish on the roof
    const q = s > 0 ? Face.from(1.065, 1.2, 1.065, -1.45) : Face.from(-1.065, -1.45, -1.065, 1.2), at = s > 0 ? 1.0 : q.len - 1.0; p.use(BLUE); sheet(p, q, rect(0, 0.62, q.len, 0.8)); p.use(RED); sheet(p, q, rect(0, 0.82, q.len, 0.88)); const w = s > 0 ? Face.from(1.03, 1.2, 1.03, -1.45) : Face.from(-1.03, -1.45, -1.03, 1.2); text(p, w, 'CP24', at, 1.62, 0.36, { center: true, face: RED, weight: 0.2, d: 0 }); text(p, w, 'LIVE EYE', at, 1.4, 0.13, { center: true, face: BLUE, weight: 0.17, d: 0 });
  }
  if (hi) { p.use(STEEL); p.cylinder([0, 2.5, -0.35], [0, 2.86, -0.35], 0.05, 0.05, 8); const d = new Geo(); d.use(VAN); d.lathe(0, 0, [[0.02, 0], [0.24, 0.035], [0.44, 0.13], [0.46, 0.14], [0.44, 0.1], [0.24, 0], [0.02, -0.035]], 14); p.append(d, m4.mul(m4.translate(0, 2.98, -0.35), m4.rotX(-0.9))); p.use(DARK); p.box(0, 2.52, -0.95, 1.1, 0.09, 0.2); }
  const wall = -636.6 - OX; g.append(p, m4.mul(m4.translate(wall + 0.95, 4.72, -527.95 + (f.len - uc) - OZ), m4.mul(m4.rotZ(-0.2), m4.mul(m4.rotY(-Math.PI / 2), m4.rotZ(0.05))))); if (!hi) return;
  // a lamp on a bent arm keeps it in sight after dark
  g.use(DARK); slab(g, f, uc - 0.09, 9.2, uc + 0.09, 9.5, 0, 0.05); g.tube([f.p(uc, 9.35, 0.03), f.p(uc, 9.78, 0.6), f.p(uc, 9.72, 1.6)], 0.035, 7); const lamp = f.p(uc, 9.66, 1.8); g.box(lamp[0], lamp[1], lamp[2], 0.56, 0.1, 0.34); g.use(GLOW); g.box(lamp[0], lamp[1] - 0.056, lamp[2], 0.44, 0.012, 0.24);
  // loose and hanging bricks round the hole, cracks that run off into the wall
  for (let i = 0; i < 44; i++) { const a = rnd() * TAU, k = 0.97 + rnd() * 0.17, b = new Geo(), c = f.p(uc + Math.cos(a) * 1.36 * k, vc + Math.sin(a) * 1.7 * k, 0.005 + rnd() * 0.05); b.use(rnd() < 0.55 ? RAW : BRICK); b.box(0, 0, 0, 0.1, 0.075, 0.21); g.append(b, m4.mul(m4.translate(c[0], c[1], c[2]), m4.mul(m4.rotY(rnd() * 1.4 - 0.7), m4.rotX(rnd() * 2.4 - 1.2)))); }
  g.use(HOLE); for (let i = 0; i < 9; i++) { let a = (i / 9) * TAU + rnd() * 0.4, u = uc + Math.cos(a) * 1.4, v = vc + Math.sin(a) * 1.75, w = 0.035; for (let k = 0; k < 4; k++) { a += (rnd() - 0.5) * 1.1; const l = 0.22 + rnd() * 0.3, x = u + Math.cos(a) * l, y = v + Math.sin(a) * l, nx = -Math.sin(a), ny = Math.cos(a), e = w * 0.6; if (k < 3) g.quad(f.p(u + nx * w, v + ny * w, 0.007), f.p(u - nx * w, v - ny * w, 0.007), f.p(x - nx * e, y - ny * e, 0.007), f.p(x + nx * e, y + ny * e, 0.007)); u = x; v = y; w = e; } }
}
/** Windows of the brick wall over the truck. */
const WINDOWS: Strip[] = [...row(3, 1.7, 10.4, 2.1, 0.8, 12.8), ...row(3, 1.7, 14.2, 2.1, 0.8, 12.8), ...row(3, 1.7, 18, 2.1, 0.8, 12.8)];

function build(hi: boolean): Geo {
  const g = new Geo(), ring = R(...RING), sit = hi ? [sitter(false), sitter(true)] : [], path = R(-636.6, -527.95, -677.25, -528, -677.3, -461.1, -648.3, -461.1); FRONTS.forEach((f, i) => front(g, hi, f, BAYS[i]!, 41 + i * 7, i === 0 ? 3 : -1, i === 0 ? 'muchQueen' : i === 1 ? 'muchJohn' : null, sit)); truck(g, hi);
  // bands and parapet run round all three fronts
  g.use(TERRA); const bands: V2[][] = hi ? [[[-0.32, 5.18], [0.2, 5.26], [0.2, 5.5], [0.36, 5.62], [0.36, 5.8], [-0.32, 6.02]], [[-0.32, 9.05], [0.16, 9.14], [0.16, 9.28], [0.04, 9.34], [0.04, 9.84], [0.2, 9.9], [0.2, 10.02], [-0.32, 10.16]], [[-0.32, 21.42], [0.14, 21.58], [0.14, 21.84], [0.44, 22.02], [0.44, 22.3], [-0.1, 22.38], [-0.1, 23.56], [0.02, 23.62], [0.02, 23.8], [-0.4, 23.8], [-0.4, 21.9]]] : [[[0, 5.2], [0.3, 5.3], [0.3, 5.9], [0, 6]], [[0, 21.5], [0.4, 22], [0.4, 22.3], [0, 22.4]], [[0, 23.8], [-0.4, 23.8], [-0.4, 21.9]]]; for (const p of bands) sweep(g, path, false, p);
  // brick towards the yard; windows from the second storey up, above the roof of the wing where that stands in front
  const up = [10.4, 14.2, 18], open: Record<number, Strip[]> = { 2: up.slice(1).flatMap((v) => row(4, 1.7, v, 2.1, 0.8, 19)), 4: up.slice(1).flatMap((v) => row(2, 1.7, v, 2.1, 0.8, 9.6)), 5: [6.2, ...up].flatMap((v) => row(3, 1.7, v, 2.1, 0.8, 13)), 8: [6.2, ...up].flatMap((v) => row(4, 1.7, v, 2.1, 0.8, 16.6)), 9: up.flatMap((v) => row(3, 1.7, v, 2.1, 5.4, 16.4)) };
  block(g, hi, ring, 0.1, 23.2, { wall: BRICK, seam: SEAM, line: 0, cope: L.panelGrey }, { open, skip: [0, 1, 10, 11], seed: 5, roof: false, piers: 5.4 }); g.use(ROOF); g.cap(ring, 22);
  if (hi) for (const [a, b, c, d] of WINDOWS) { const f = EAST, l = rect(a, b, c, d); g.use(BRICK); reveal(g, f, l, 0, -0.22); g.use(litGlass((a * 7.3 + b * 3.1) % 1)); sheet(g, f, l, [], -0.22); g.use(DARK); slab(g, f, (a + c) / 2 - 0.03, b, (a + c) / 2 + 0.03, d, -0.22, -0.16, 'tb'); slab(g, f, a, lerp(b, d, 0.62) - 0.025, c, lerp(b, d, 0.62) + 0.025, -0.22, -0.16, 'lr'); slab(g, f, a - 0.05, b - 0.08, c + 0.05, b, -0.05, 0.06, 'lr'); }
  // low annex in the yard; houses of machines, dishes and a mast on the roof
  const annex = R(-653.8, -514.5, -653.8, -509.1, -642, -509.1, -642, -514.45); block(g, hi, annex, 0.1, 4.8, { wall: BRICK, seam: SEAM, line: 0 }, { skip: [0, 3] }); if (hi) { const f = F(-653.8, -509.1, -642, -509.1); g.use(L.panelGrey); slab(g, f, 1.2, 0.12, 4.6, 3.6, 0, 0.06, 'b'); g.use(DARK); slab(g, f, 1.08, 3.6, 4.72, 3.76, 0, 0.14); steelDoor(g, f, 7.2, 8.3, 0.12, 2.3, { leaf: DARK, hinge: 'r' }); }
  const house = R(-668, -508, -668, -497, -659.8, -497, -659.8, -508); g.use(L.panelGrey); g.extrude(house, 21.9, 25.4, { top: true, bottom: false, topMat: ROOF }); if (!hi) return clean(g);
  g.use(SEAM); for (const f of Face.ring(house)) for (let v = 22.6; v < 24.9; v += 0.3) g.quad(f.p(0.6, v, 0.01), f.p(f.len - 0.6, v, 0.01), f.p(f.len - 0.6, v + 0.12, 0.01), f.p(0.6, v + 0.12, 0.01));
  for (const [x, z, r, a, t] of [[-653.2, -474, 1.9, 0.5, 0.85], [-659.5, -470.5, 1.35, 0.3, 0.8], [-651.8, -467.6, 1.1, 0.7, 0.95]] as const) { const d = new Geo(); d.use(L.panelWhite); d.lathe(0, 0, [[0.03, 0], [r * 0.4, r * 0.05], [r * 0.75, r * 0.19], [r, r * 0.35], [r * 0.99, r * 0.31], [r * 0.75, r * 0.15], [r * 0.4, r * 0.01], [0.03, -0.05]], 20); d.use(STEEL); for (let k = 0; k < 3; k++) { const q = (k / 3) * TAU; beam(d, [Math.cos(q) * r * 0.8, r * 0.22, Math.sin(q) * r * 0.8], [0, r * 0.85, 0], 0.05, 0.05, [0, 1, 0], false); } d.box(0, r * 0.86, 0, 0.16, 0.24, 0.16); const c: V3 = [x - OX, 22.3 + r, z - OZ]; g.append(d, m4.mul(m4.translate(...c), m4.mul(m4.rotY(a), m4.rotX(t)))); g.use(STEEL); g.cylinder([c[0], 21.95, c[2]], [c[0], c[1] - 0.04, c[2]], 0.12, 0.1, 10); g.box(c[0], 22.05, c[2], 1.2, 0.14, 1.2, ''); }
  g.use(STEEL); const mx = -664 - OX, mz = -502.5 - OZ, legs: V2[] = [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]; legs.forEach(([a, b], i) => { const [c, d] = legs[(i + 1) % 4]!; beam(g, [mx + a, 25.35, mz + b], [mx + a * 0.4, 37, mz + b * 0.4], 0.07, 0.07, [1, 0, 0], false); for (let k = 0; k < 8; k++) { const s = (q: number): number => 1 - 0.6 * q, y = (q: number): number => 25.4 + 11.6 * q, p = k / 8, e = (k + 1) / 8; beam(g, [mx + a * s(p), y(p), mz + b * s(p)], [mx + c * s(e), y(e), mz + d * s(e)], 0.035, 0.035, [0, 1, 0], false); } }); g.cylinder([mx, 36.9, mz], [mx, 41, mz], 0.05, 0.03, 8);
  return clean(g);
}

export const queen299: LandmarkDef = {
  id: 'queen-299', name: '299 Queen Street West', blurb: 'White terracotta palace of a Methodist printing house, 1915. From 1987 Citytv and MuchMusic went on air from here, and a news truck still bursts out of the east wall.', x: OX, z: OZ, yaw: 0,
  clear: ([[-651, -497.8], [-647.9, -511.8], [-655.3, -495.5], [-645.8, -488.4]] as const).map(([x, z]) => [x - 0.6, z - 0.6, x - 0.6, z + 0.6, x + 0.6, z + 0.6, x + 0.6, z - 0.6]), view: lookFrom(-622, -546, -640, -524),
  build() {
    const lights: PropLight[] = [{ pos: NORTH.p(NORTH.len / 2, 3.6, 0.9), color: [1, 0.82, 0.58], intensity: 18, range: 10 }, { pos: [-632.3 - OX, 4.9, -522 - OZ], color: [1, 0.92, 0.78], intensity: 90, range: 18, dir: [0.8, -0.6, 0], cone: 0.75 }, { pos: EAST.p(7.7, 9.5, 1.8), color: [1, 0.88, 0.7], intensity: 55, range: 9.5, dir: [0.1, -0.99, 0], cone: 1.25 }];
    for (const [f, n, step] of [[NORTH, 7, 2], [WEST, 11, 3]] as const) { const b = opens(f, n); for (let i = 0; i < n; i += step) lights.push({ pos: f.p((b[i]![0] + b[i]![1]) / 2, 6.1, 1.5), color: [1, 0.9, 0.74], intensity: 210, range: 24, dir: [-f.nx * 0.22, 0.97, -f.nz * 0.22], cone: 1.05 }); }
    return { geo: build(true), far: build(false), lights, solid: [[-677.3, -528, -677.3, -461.1, -648.3, -461.1, -648.3, -480.8, -642.5, -491.3, -653.8, -497.1, -653.8, -509.1, -642, -509.1, -642, -514.4, -636.6, -514.4, -636.6, -528]] };
  },
};
