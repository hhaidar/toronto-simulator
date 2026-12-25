/**
 * Toronto City Hall (Viljo Revell, 1965). Model origin = centre of the council chamber, axes along the grid.
 * Tower, chamber and podium outlines are the mapped footprints; heights 99.5 m and 79.4 m.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { Face, TAU, beam, ccw, clean, doors, evenPath, lerp, lookFrom, pathLength, pathOffset, rect, sheet, shift, slab, smoothPath, sweep, along, text } from './kit.ts';
import { Emit, GL, L, M, litGlass } from './mats.ts';
import { defineMaterial } from '../../core/materials.ts';
import { hall as pane } from './halls.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -21.63, OZ = -759.55, S = (r: number[]) => shift(r, -OX, -OZ);

/** Ribbed precast: the corrugated layer supplies the fine flutes, geometry the panel joints. */
const RIB = [1, 0.965, 1.03].map((k, i) => defineMaterial(`lm.ch.precast${i}`, { color: [0.735 * k, 0.72 * k, 0.685 * k], rough: 0.88, tex: 'metal_corrugated' }));
const PLAIN = defineMaterial('lm.ch.precast.plain', { color: [0.7, 0.685, 0.65], rough: 0.88, tex: 'concrete' });
const DOMESEAM = defineMaterial('lm.ch.dome.seam', { color: [0.74, 0.745, 0.74], rough: 0.55 });
const JOINT = defineMaterial('lm.ch.joint', { color: [0.3, 0.29, 0.27], rough: 0.95 });
const PIER = defineMaterial('lm.ch.pier', { color: [0.575, 0.56, 0.53], rough: 0.88, tex: 'concrete' });
const FASCIA = defineMaterial('lm.ch.fascia', { color: [0.63, 0.612, 0.578], rough: 0.88, tex: 'concrete' });
const SPAN = defineMaterial('lm.ch.spandrel', { color: [0.54, 0.525, 0.497], rough: 0.85, tex: 'concrete' });
const LOUVRE = defineMaterial('lm.ch.louvre', { color: [0.12, 0.115, 0.11], rough: 0.7, metal: 0.2 });
const DOME = defineMaterial('lm.ch.dome', { color: [0.87, 0.875, 0.87], rough: 0.48, emissive: [1, 0.95, 0.88], emit: 0.35, channel: Emit.Night });
const BOWL = defineMaterial('lm.ch.bowl', { color: [0.4, 0.39, 0.37], rough: 0.85, tex: 'concrete' });
const BRONZE = defineMaterial('lm.ch.archer', { color: [0.16, 0.19, 0.15], rough: 0.42, metal: 0.7 });
const ROOF = 7.45, TOP = 8.55, SOF = 5.6;

interface Tower { shell: number[]; front: number[]; top: number; floors: number; belts: number[]; plant: [number, number]; seed: number }
const EAST: Tower = {
  shell: S([3.15, -732.29, 6.8, -728.74, 7.3, -728.53, 7.76, -728.55, 8.06, -728.76, 8.21, -729.04, 11.66, -734.91, 14.23, -739.97, 16.39, -745.04, 17.66, -748.01, 18.74, -751.32, 19.99, -755.89, 20.79, -760.4, 20.99, -765.17, 20.71, -769.67, 19.9, -773.26, 18.34, -777.11, 16.6, -780.46, 13.88, -783.86, 9.86, -788.15, 4.71, -791.84, -1.88, -795.86, -10.33, -799.98, -17.33, -802.7, -17.78, -802.8, -18.23, -802.72, -18.68, -802.5, -19.01, -802.19, -19.18, -801.79, -19.31, -801.33, -19.76, -796.63]),
  front: S([-19.12, -793.31, -12.18, -789.19, -8.89, -786.89, -6.32, -785.02, -3.28, -782.6, -1.13, -780.84, 0.67, -778.78, 3.34, -775.32, 5.07, -772.14, 6.7, -767.24, 7.33, -764.69, 7.69, -761.39, 7.71, -757.8, 6.79, -751.95, 4.63, -743.7, 1.2, -735.76]),
  top: 99.5, floors: 27, belts: [33, 65.4], plant: [11, 12], seed: 995,
};
const WEST: Tower = {
  shell: S([-30.08, -793.48, -31.02, -796.97, -31.46, -798.15, -31.83, -798.65, -32.35, -798.87, -33.07, -798.9, -33.85, -798.63, -41.72, -794.1, -49.22, -788.95, -52.56, -786.13, -54.75, -783.93, -56.38, -781.83, -58.16, -778.68, -59.96, -775, -61.18, -771.85, -61.72, -768.73, -62.17, -765.02, -62.03, -761.43, -61.54, -757.65, -60.57, -752.45, -59.06, -747.63, -57.03, -741.81, -55.16, -737.2, -54.86, -736.63, -54.59, -736.38, -54.19, -736.27, -53.8, -736.37, -53.44, -736.66, -49.62, -739.77]),
  front: S([-47.32, -742.56, -49.47, -750.94, -50.32, -757.64, -50.21, -762.79, -49.68, -766.08, -48.62, -769.32, -47.59, -771.95, -45.49, -775.56, -43.73, -778.18, -41.14, -781.25, -37.37, -784.4, -30.52, -789.57]),
  top: 79.4, floors: 21, belts: [31.6, 51], plant: [8, 9], seed: 794,
};

function tower(g: Geo, hi: boolean, t: Tower): void {
  const r = rng(t.seed), y0 = ROOF - 0.2, { top } = t, sh = t.shell;
  // ---- ribbed shell, panel by panel. The sharp little noses keep their own points.
  const path = hi ? evenPath(smoothPath(sh, 0.5, 0.5), 1.52) : evenPath(sh, 8), faces: Face[] = []; for (let i = 0; i + 3 < path.length; i += 2) faces.push(Face.from(path[i]!, path[i + 1]!, path[i + 2]!, path[i + 3]!));
  let u = 0; faces.forEach((f, i) => { g.use(RIB[hi ? Math.floor(r() * 3) : 0]!); g.quad(f.p(0, y0), f.p(f.len, y0), f.p(f.len, top), f.p(0, top), [[u, y0], [u + f.len, y0], [u + f.len, top], [u, top]]); u += f.len; if (hi && i) { g.use(JOINT); slab(g, f, -0.05, y0, 0.05, top - 0.5, -0.06, 0.014, 'lrtb'); } });
  if (hi) { // raised ribs either side of each joint give the backs their strong vertical grain
    g.use(RIB[2]!); faces.forEach((f, i) => { if (i) slab(g, f, 0.06, y0, 0.2, top - 0.5, 0, 0.11, 'tb'); });
    for (const b of t.belts) { g.use(JOINT); sweep(g, path, false, [[0.118, b - 0.1], [0.118, b]], 0, false); g.use(PLAIN); sweep(g, path, false, [[0.0, b], [0.135, b], [0.135, b + 0.36], [0.0, b + 0.46]], 0, false); }
  }
  // ---- concave office front
  const front = smoothPath(t.front, hi ? 3.3 : 9), Ln = pathLength(front), fh = (top - ROOF - 1.6) / t.floors, pier = 3.4;
  const inner = pathOffset(front, -0.42), nseg = front.length / 2 - 1, seg = (p: number[], i: number) => Face.from(p[i * 2]!, p[i * 2 + 1]!, p[i * 2 + 2]!, p[i * 2 + 3]!);
  const edge = Math.max(1, Math.round(pier / (Ln / nseg))); // solid piers at both ends
  g.use(PIER); for (const [a, b] of [[0, edge], [nseg - edge, nseg]] as const) { sweep(g, front.slice(a * 2, b * 2 + 2), false, [[0, y0], [0, top]], 0, false); }
  for (const [i, e] of [[edge, 0], [nseg - edge, 1]] as const) { const o: V3 = [front[i * 2]!, 0, front[i * 2 + 1]!], n: V3 = [inner[i * 2]!, 0, inner[i * 2 + 1]!], A = e ? n : o, B = e ? o : n; g.quad([A[0], y0, A[2]], [B[0], y0, B[2]], [B[0], top, B[2]], [A[0], top, A[2]]); }
  const mid = front.slice(edge * 2, (nseg - edge) * 2 + 2), midIn = inner.slice(edge * 2, (nseg - edge) * 2 + 2), m = mid.length / 2 - 1;
  for (let k = 0; k < t.floors; k++) {
    const a = ROOF + k * fh, dark = k >= t.plant[0] && k <= t.plant[1] || k === t.floors - 1; if (!hi && k % 2) continue; const H = hi ? 1 : 2;
    for (let i = 0; i < m; i++) { const f = seg(midIn, i); g.use(dark ? LOUVRE : hi ? litGlass(r()) : GL.dim); g.quad(f.p(0, a), f.p(f.len, a), f.p(f.len, a + fh * H), f.p(0, a + fh * H)); }
    if (dark && k !== t.plant[0]) continue; g.use(SPAN); sweep(g, mid, false, hi ? [[-0.42, a - 0.02], [0, a - 0.02], [0, a + 0.86], [-0.42, a + 0.86]] : [[0, a], [0, a + 1.3]], 0, false);
  }
  if (hi) { const fine = evenPath(midIn, 1.1); g.use(L.frameDark); for (let i = 1; i + 1 < fine.length / 2; i++) { const f = Face.from(fine[i * 2]!, fine[i * 2 + 1]!, fine[i * 2 + 2]!, fine[i * 2 + 3]!); slab(g, f, -0.045, ROOF, 0.045, top - 1.6, 0, 0.13, 'tb'); } }
  // ---- ends of the office slab and the glazed slot between it and the shell
  const a0: V2 = [front[0]!, front[1]!], a1: V2 = [front[front.length - 2]!, front[front.length - 1]!], b0: V2 = [sh[0]!, sh[1]!], b1: V2 = [sh[sh.length - 2]!, sh[sh.length - 1]!];
  for (const [p, q] of [[a1, b0], [b1, a0]] as [V2, V2][]) { // both run in ring order
    const f = Face.from(p[0], p[1], q[0], q[1]), isA = p === a1, w = f.len, cut = isA ? w * 0.5 : w * 0.5; const e0 = isA ? 0 : cut, e1 = isA ? cut : w; g.use(PIER); sheet(g, f, rect(e0, y0, e1, top)); g.use(GL.dim); const s0 = isA ? cut : 0, s1 = isA ? w : cut; g.quad(f.p(s0, y0, -0.7), f.p(s1, y0, -0.7), f.p(s1, top - 0.8, -0.7), f.p(s0, top - 0.8, -0.7));
    g.use(PIER); g.quad(f.p(cut, y0, isA ? 0 : -0.7), f.p(cut, y0, isA ? -0.7 : 0), f.p(cut, top, isA ? -0.7 : 0), f.p(cut, top, isA ? 0 : -0.7)); const o = isA ? w : 0; g.use(RIB[0]!); g.quad(f.p(o, y0, isA ? -0.7 : 0), f.p(o, y0, isA ? 0 : -0.7), f.p(o, top, isA ? 0 : -0.7), f.p(o, top, isA ? -0.7 : 0));
    if (hi) { g.use(SPAN); for (let k = 0; k < t.floors; k++) slab(g, f, s0, ROOF + k * fh - 0.05, s1, ROOF + k * fh + 0.2, -0.7, -0.45, 'lr'); }
  }
  // ---- roof with a rounded coping
  const ring = [...front, ...sh]; const R = ccw(ring); g.use(M.concrete); g.cap(R, top - 0.5); g.use(PIER);
  sweep(g, R, true, hi ? [[0, top - 0.62], [0.24, top - 0.5], [0.3, top - 0.2], [0.18, top], [-0.35, top], [-0.35, top - 0.5]] : [[0.2, top - 0.6], [0.2, top], [-0.35, top]]);
  if (hi) { const c = along(sh, pathLength(sh) * 0.5), q = along(front, Ln * 0.5), cx = (c.x + q.x) / 2, cz = (c.z + q.z) / 2; g.use(PIER); g.box(cx, top + 0.9, cz, 4.4, 2.8, 14, 'y'); g.use(M.galvanised); if (t === EAST) g.cylinder([cx, top + 2.2, cz - 4], [cx, top + 15, cz - 4], 0.14, 0.05, 6, false); }
}

function chamber(g: Geo, hi: boolean): void {
  const n = hi ? 72 : 28, H = (p: V2[]) => g.lathe(0, 0, p, n);
  g.use(GL.lobby); H([[13, ROOF], [13, 12.4]]); g.use(BOWL); H([[13.6, 12.3], [17.6, 13.5], [21.7, 15.2], [21.7, 15.2], [21.8, 15.55], [21.8, 15.55], [20.2, 15.62]]); H([[12.9, 12.45], [13.6, 12.3]]);
  g.use(GL.lobby); H([[20.2, 15.6], [20.2, 17.5]]); g.use(BOWL); H([[20.2, 17.5], [23.5, 17.4]]);
  g.use(DOME); H([[23.45, 17.35], [23.75, 17.4], [23.75, 17.4], [23.75, 17.8], [23.75, 17.8], [21.6, 18.85], [18.6, 20.15], [14.8, 21.55], [10.4, 22.85], [5.6, 23.75], [2.4, 24.02], [0.01, 24.05]]);
  if (!hi) return;
  // folded struts carrying the shell
  g.use(BOWL); const ns = 40, P = (r: number, a: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r]; for (let i = 0; i < ns; i++) { const a = (i / ns) * TAU, b = ((i + 0.5) / ns) * TAU, c = ((i + 1) / ns) * TAU, up = P(1, b, 0); beam(g, P(21.5, a, 15.45), P(23.1, b, 17.42), 0.26, 0.22, up, false); beam(g, P(23.1, b, 17.42), P(21.5, c, 15.45), 0.26, 0.22, up, false); }
  const prof: V2[] = [[23.75, 17.8], [21.6, 18.85], [18.6, 20.15], [14.8, 21.55], [10.4, 22.85], [5.6, 23.75], [2.4, 24.02]];
  g.use(DOMESEAM); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, e = 0.035, q = (p: V2, s: number): V3 => [Math.cos(a) * p[0] - Math.sin(a) * e * s, p[1] + 0.012, Math.sin(a) * p[0] + Math.cos(a) * e * s]; for (let k = 0; k < (i % 2 ? 4 : 6); k++) g.quad(q(prof[k]!, 1), q(prof[k]!, -1), q(prof[k + 1]!, -1), q(prof[k + 1]!, 1)); }
  g.use(L.frameDark); for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU, p = P(13.05, a, 0); g.box(p[0], 9.9, p[2], 0.12, 5, 0.12, 'yY'); }
}

const WALL = S([-78.45, -817.71, -78.77, -738.24, -78.85, -719.81, -38.69, -709.83, -14.69, -709.64, -0.93, -709.53, 5.06, -708.68, 9.55, -707.39, 14.4, -705.04, 19.57, -701.94, 23.77, -698.29, 27.61, -694.29, 31.83, -688.95, 33.63, -685.27, 33.68, -704.74, 33.65, -726.8, 35.56, -727.07, 36, -818.1]);
const SLAB = S([-80.4, -819, -80.4, -718.1, -0.3, -698, -0.3, -708.3, 5.5, -707.2, 10.1, -705.6, 15, -703.2, 20.3, -699.9, 24.8, -696.1, 28.7, -691.9, 32.6, -686.6, 35.2, -680.4, 35.2, -725.6, 37.4, -725.6, 37.4, -819]);
/** Its parapet opens where the ramp of the square arrives and at the link to the east walk (src/models/landmarks/square-landings.ts): both ends of each gap, in the order of the ring. */
const GAPS = [[-0.3, -699.95], [-0.3, -705.93], [35.2, -709.82], [35.2, -714.78]].map(([x, z]): V2 => [x! - OX, z! - OZ]) as [V2, V2, V2, V2];

function podium(g: Geo, hi: boolean): void {
  // broad fascia over recessed glass
  g.use(FASCIA); const P = (i: number): V2 => [SLAB[i * 2]!, SLAB[i * 2 + 1]!], [r0, r1, l0, l1] = GAPS, open = (x: number, z: number): boolean => ([[r0, r1], [l0, l1]] as const).some(([a, b]) => Math.abs(x - a[0]) < 0.1 && z < a[1] && z > b[1]);
  for (const run of [[...r1, ...[3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap(P), ...l0], [...l1, ...[12, 13, 0, 1, 2].flatMap(P), ...r0]]) sweep(g, run, false, [[0, SOF], [0, TOP], [-0.45, TOP], [-0.45, ROOF]]); for (const gap of [[...r0, ...r1], [...l0, ...l1]]) sweep(g, gap, false, [[0, SOF], [0, ROOF]], 0, false);
  if (hi) { g.use(JOINT); for (const f of Face.ring(SLAB)) { const n = Math.floor(f.len / 6.1); for (let i = 1; i <= n; i++) { const u = (f.len * i) / (n + 1), q = f.p(u, 0); slab(g, f, u - 0.02, SOF, u + 0.02, open(q[0], q[2]) ? ROOF : TOP, 0, 0.012, 'lrtb'); } } }
  g.use(M.concrete); g.cap(SLAB, ROOF); g.use(PIER); g.cap(SLAB, SOF, false);
  for (const [i, f] of Face.ring(WALL).entries()) {
    const south = f.nz > 0.4 || (f.o[0] > 20 && f.o[2] > 40), w = f.len; g.use(south ? pane(i < 3 ? 'cityHallWest' : i < 5 ? 'cityHall' : 'cityHallEast') : GL.dim); g.quad(f.p(0, 0.1), f.p(w, 0.1), f.p(w, SOF), f.p(0, SOF));
    if (!hi) continue; const n = Math.max(1, Math.round(w / (south ? 2.1 : 4.2))); g.use(L.frameDark); for (let i = 0; i <= n; i++) { const u = Math.min(w - 0.1, Math.max(0, (w * i) / n - 0.05)); slab(g, f, u, 0.1, u + 0.1, SOF, 0, 0.12, 'tb'); } slab(g, f, 0, 3.05, w, 3.17, 0, 0.09, 'lr'); g.use(PIER); slab(g, f, 0, 0.1, w, 0.42, 0, 0.16, 'lr');
    if (!south) { const c = Math.max(1, Math.round(w / 8.6)); for (let i = 0; i < c; i++) { const u = (w * (i + 0.5)) / c; slab(g, f, u - 0.45, 0.1, u + 0.45, SOF, 0, 0.7, 'tb'); } }
  }
  // round columns under the square's edge
  g.use(PIER); const edge = pathOffset(S([-80.4, -718.1, -0.3, -698]), -1.3), Le = pathLength(edge); for (let i = 0; i <= 10; i++) { const p = along(edge, 1.6 + ((Le - 3) * i) / 10); g.cylinder([p.x, 0.1, p.z], [p.x, SOF, p.z], 0.48, 0.48, hi ? 18 : 6, false); }
  const cv = pathOffset(S([10.1, -705.6, 15, -703.2, 20.3, -699.9, 24.8, -696.1, 28.7, -691.9, 32.6, -686.6]), -0.9), Lc = pathLength(cv); for (let i = 0; i < 4; i++) { const p = along(cv, 1 + ((Lc - 2) * i) / 3); g.cylinder([p.x, 0.1, p.z], [p.x, SOF, p.z], 0.42, 0.42, hi ? 16 : 6, false); }
  // roof gardens
  g.use(M.grass); for (const r of [[-75, -757, -75, -736, -66, -738, -60, -757], [-74, -733.6, -74, -722, -50, -717, -49, -729], [-52, -733, -52, -716.4, -13.4, -707.4, -13.4, -716.5, -30, -721], [13, -742, 13, -733, 31, -733, 31, -742], [6.4, -722.4, 6.4, -711.4, 17.6, -711.4, 17.6, -722.4], [-74, -812, -74, -792, -60, -792, -44, -803, -44, -812]]) { const q = ccw(S(r)); g.extrude(q, ROOF, ROOF + 0.32); }
  if (hi) {
    // main doors under the overhang, name over them
    const f = Face.from(-22.4 - OX, -709.7 - OZ, -7 - OX, -709.58 - OZ); g.use(PIER); slab(g, f, 0.6, 0.1, f.len - 0.6, 3.6, 0, 1.5, 'b'); doors(g, f.sub(1, f.len - 1, 0.13, 1.52), 0, f.len - 2, 2.75, 10, { frame: L.bronze, glass: pane('cityHall'), pull: L.brass, transom: 0.35, lite: true }); text(g, f, 'CITY HALL', f.len / 2, 3.02, 0.42, { center: true, d: 1.53, depth: 0.05, face: L.letterWhite, side: L.panelGrey });
    // recessed downlights in the soffit
    g.use(M.lampWarm); for (let i = 0; i < 9; i++) for (const d of [3.4, 6.6]) { const q = along(edge, 8 + i * 8); const x = q.x + q.dz * (d - 1.3), z = q.z - q.dx * (d - 1.3); g.quad([x - 0.16, SOF - 0.015, z - 0.16], [x + 0.16, SOF - 0.015, z - 0.16], [x + 0.16, SOF - 0.015, z + 0.16], [x - 0.16, SOF - 0.015, z + 0.16]); }
    // terrace rail behind the south parapet
    g.use(M.steel); const rp = pathOffset(S([-80.4, -718.1, -0.3, -698]), -0.24); g.tube([[rp[0]!, TOP + 0.24, rp[1]!], [rp[2]!, TOP + 0.24, rp[3]!]], 0.035, 6, false); for (let i = 0; i <= 20; i++) { const p = along(rp, (pathLength(rp) * i) / 20.001); g.box(p.x, TOP + 0.12, p.z, 0.05, 0.24, 0.05, 'yY'); }
    archer(g, -45 - OX, -700.5 - OZ);
  }
}

/** Large rounded bronze abstract on a low round base in front of the doors. */
function archer(g: Geo, x: number, z: number): void {
  g.use(L.graniteDark); g.cylinder([x, 0.1, z], [x, 0.55, z], 1.7, 1.7, 24, 'top'); g.use(BRONZE);
  const bend = (pts: V3[], r: number[], sz: number) => { // swelling limbs, flattened front to back
    const n = 20, t = new Geo(); t.use(BRONZE); const cr = (k: number, q: number) => { const i = Math.min(pts.length - 2, Math.floor(q)), f = q - i, P = (j: number) => (k < 3 ? pts[Math.max(0, Math.min(pts.length - 1, j))]![k]! : r[Math.max(0, Math.min(r.length - 1, j))]!), a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
    const path = Array.from({ length: n + 1 }, (_, i) => { const q = (i / n) * (pts.length - 1); return [cr(0, q), cr(1, q), cr(2, q) / sz] as V3; }); t.tube(path, (u) => cr(3, u * (pts.length - 1)), 12, true); g.append(t, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, sz, 0, x, 0, z, 1]); };
  bend([[-0.95, 0.5, 0], [-1.0, 1.15, 0.05], [-1.2, 1.95, 0.05], [-0.65, 2.75, 0], [0.35, 2.6, -0.05], [1.15, 2.2, 0], [1.05, 1.25, 0.05], [0.75, 0.5, 0]], [0.42, 0.55, 0.42, 0.5, 0.36, 0.52, 0.46, 0.44], 0.72);
  bend([[-1.0, 1.75, 0.1], [-0.2, 1.62, 0.18], [0.6, 1.72, 0.1], [1.2, 1.95, 0]], [0.36, 0.5, 0.36, 0.3], 0.7);
}

function build(hi: boolean): Geo { const g = new Geo(); podium(g, hi); chamber(g, hi); tower(g, hi, EAST); tower(g, hi, WEST); return clean(g); }

export const cityHall: LandmarkDef = {
  id: 'city-hall', name: 'Toronto City Hall',
  blurb: 'Viljo Revell’s 1965 competition winner: two curved towers of unequal height cupping a white council chamber like an eye.',
  x: OX, z: OZ, yaw: 0, clear: [[-81, -820, -81, -716, -2, -696.5, 36.5, -677, 38, -820]],
  view: lookFrom(-29, -592.5, -21, -740),
  build() {
    const lights: PropLight[] = []; for (const [x, z] of [[-60, -713], [-44, -708.5], [-28, -705.5], [-12, -703.5]] as V2[]) lights.push({ pos: [x - OX, 5.4, z - OZ], color: [1, 0.86, 0.66], intensity: 11, range: 13, dir: [0, -1, 0], cone: 1.15 });
    return { geo: build(true), far: build(false), lights, solid: [shift(WALL, OX, OZ), ...[]] };
  },
};
