/**
 * Leslie Dan Pharmacy Building at College Street and University Avenue (Norman Foster, 2006): a box of pale printed glass, eight storeys high, that stands on round columns of
 * eighteen metres; below it a hall of green glass in which two closed shells hang, a lecture hall and a classroom, lit in colour after dark.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { Face, lerp, ringRect, shift, slab, sweep, TAU } from './kit.ts';
import { GL, L, litGlass } from './mats.ts';
import { pane } from './panes.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from './types.ts';

const LD = {
  frit: defineMaterial('leslie.frit', { color: [0.52, 0.575, 0.565], rough: 0.24, metal: 0.25 }),
  joint: defineMaterial('leslie.joint', { color: [0.16, 0.18, 0.18], rough: 0.5, metal: 0.4 }),
  column: defineMaterial('leslie.column', { color: [0.68, 0.665, 0.62], rough: 0.78, tex: 'concrete', texSize: 4 }),
  soffit: defineMaterial('leslie.soffit', { color: [0.3, 0.31, 0.32], rough: 0.6, metal: 0.3 }),
  blue: defineMaterial('leslie.pod.blue', { color: [0.72, 0.75, 0.78], rough: 0.35, metal: 0.2, emissive: [0.16, 0.5, 1], emit: 0.75, channel: Emit.Interior, noSnow: true }),
  amber: defineMaterial('leslie.pod.amber', { color: [0.78, 0.75, 0.72], rough: 0.35, metal: 0.2, emissive: [1, 0.42, 0.16], emit: 0.75, channel: Emit.Interior, noSnow: true }),
  ceiling: defineMaterial('leslie.hall.ceiling', { color: [0.8, 0.82, 0.81], rough: 0.8, noSnow: true, emissive: [0.9, 1, 0.95], emit: 0.22, channel: Emit.Interior }),
  wall: defineMaterial('leslie.hall.wall', { color: [0.66, 0.69, 0.68], rough: 0.8, noSnow: true }),
  floor: defineMaterial('leslie.hall.floor', { color: [0.42, 0.43, 0.43], rough: 0.5, noSnow: true }),
} as const;
const HALL = pane({ size: [2.26, 3.6], joint: [0.035, 0.045], metal: [0.12, 0.16, 0.155], tint: [0.55, 0.8, 0.72], mirror: 0.14, clear: 0.78, tilt: 0.0014, bulge: 0.001 });

const X = -97.65, Z = 993.75, A = 20.85, B = 17.35, Y0 = 18.2, Y1 = 56.3, FL = 4.25, HX0 = -16.3, HX1 = 10.85, HZ0 = -13.7, HZ1 = 10.35;
/** Foot and top of the dark window band of storey k. */ const band = (k: number): [number, number] => [Y0 + 3.45 + k * FL, Y0 + 4.25 + k * FL];

function box(g: Geo, hi: boolean, lines: Geo): void {
  Face.ring(ringRect(-A, -B, A, B)).forEach((f, i) => {
    const n = i % 2 ? 13 : 11, w = f.len / n; g.use(LD.frit); let v = Y0; for (let k = 0; k <= 7; k++) { const t = k < 7 ? band(k)[0] : Y1; g.quad(f.p(0, v), f.p(f.len, v), f.p(f.len, t), f.p(0, t)); v = k < 7 ? band(k)[1] : v; }
    for (let k = 0; k < 7; k++) { const [a, b] = band(k); for (let j = 0; j < (hi ? n : 3); j++) { const s = f.len / (hi ? n : 3); g.use(litGlass(((i * 7 + k * 5 + j * 3) % 11) / 11)); g.quad(f.p(j * s, a), f.p((j + 1) * s, a), f.p((j + 1) * s, b), f.p(j * s, b)); } }
    // larger windows below the bands: at the north end of the west and the east side, scattered on the south side
    if (hi) { const P = (j: number, k: number, d: number): void => { const [a] = band(k); g.use(litGlass(((j * 5 + k * 3 + i) % 9) / 9)); g.quad(f.p(j * w, a - d, 0.012), f.p((j + 1) * w, a - d, 0.012), f.p((j + 1) * w, a, 0.012), f.p(j * w, a, 0.012)); };
      for (let k = 0; k < 7; k++) for (let j = 0; j < n; j++) { const e = i === 0 ? j : i === 2 ? n - 1 - j : -1; if (e >= 0 && e < 6) P(j, k, e < 3 ? 2.3 : 1.15); if (i === 1 && j > 1 && j < 8 && k < 3) P(j, k, 1.15); }
      lines.use(LD.joint); for (let j = 0; j <= n; j++) lines.quad(f.p(j * w - 0.03, Y0, 0.02), f.p(j * w + 0.03, Y0, 0.02), f.p(j * w + 0.03, Y1, 0.02), f.p(j * w - 0.03, Y1, 0.02)); for (let k = 0; k < 9; k++) for (let r = 0; r < 4; r++) { const y = Y0 + k * FL + (r < 3 ? r * 1.15 : 3.45); if (y > Y1 - 0.3) continue; lines.quad(f.p(0, y - 0.025, 0.018), f.p(f.len, y - 0.025, 0.018), f.p(f.len, y + 0.025, 0.018), f.p(0, y + 0.025, 0.018)); } }
  });
  const r = ringRect(-A, -B, A, B); g.use(LD.joint); sweep(g, r, true, [[0.03, Y1 - 0.12], [0.08, Y1 - 0.12], [0.08, Y1 + 0.35], [-0.35, Y1 + 0.35], [-0.35, Y1]], 0, false); g.use(M.concreteDark).cap(r, Y1 + 0.02); g.use(LD.frit).box(-5.8, Y1 + 0.75, 9.4, 12.3, 1.5, 5, 'y'); if (hi) { g.use(M.galvanised); for (const x of [6, 11, 15.5]) g.box(x, Y1 + 0.9, -4, 3.2, 1.7, 5.5, 'y'); }
  g.use(LD.soffit); g.quad([-A, Y0, B], [-A, Y0, -B], [A, Y0, -B], [A, Y0, B]); if (hi) { g.use(M.lampWarm); for (let i = 0; i < 9; i++) { const x = lerp(-18, 18, i / 8); g.quad([x - 0.16, Y0 - 0.02, 15], [x - 0.16, Y0 - 0.02, 14.68], [x + 0.16, Y0 - 0.02, 14.68], [x + 0.16, Y0 - 0.02, 15]); } for (let i = 0; i < 6; i++) { const z = lerp(-14, 12, i / 5); for (const x of [14.4, -18.3]) g.quad([x - 0.16, Y0 - 0.02, z + 0.16], [x - 0.16, Y0 - 0.02, z - 0.16], [x + 0.16, Y0 - 0.02, z - 0.16], [x + 0.16, Y0 - 0.02, z + 0.16]); } }
}
export const COLS: [number, number][] = [...Array.from({ length: 7 }, (_, i): [number, number] => [-19.8 + i * 6.6, 16.25]), ...[-16.25, -8.2, -0.1, 8].flatMap((z): [number, number][] => [[19.8, z], [-19.8, z]]), ...[-13.2, -6.6, 0, 6.6, 13.2].map((x): [number, number] => [x, -16.25])];

/** One of the two shells: an egg on its side, flat where its floor is, held by rods. */
function pod(g: Geo, hi: boolean, mat: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): void {
  const n = hi ? 20 : 8, m = hi ? 10 : 4, P = (i: number, j: number): [number, number, number] => { const t = (i / n) * TAU, p = (j / m) * Math.PI, s = Math.pow(Math.sin(p), 0.8), y = -Math.cos(p); return [cx + Math.cos(t) * s * rx, cy + Math.max(-0.86, y) * ry, cz - Math.sin(t) * s * rz]; };
  g.use(mat); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (j === 0) g.face3(a, c, d); else if (j === m - 1) g.face3(a, b, c); else g.quad(a, b, c, d); }
  if (!hi) return; g.use(M.steel); for (const [a, b] of [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]] as const) g.cylinder([cx + a * rx, cy + ry * 0.7, cz + b * rz], [cx + a * rx, Y0 - 0.3, cz + b * rz], 0.05, 0.05, 5, false); g.use(L.panelWhite); g.box(cx, cy + ry * 0.98, cz, rx * 0.9, 0.12, rz * 0.9); for (const s of [-1, 1]) g.box(cx, cy + ry + 0.5, cz + s * rz * 0.45, rx * 0.9, 0.06, 0.05);
}
function hall(g: Geo, hi: boolean, panes?: Geo): void {
  const faces = Face.ring(ringRect(HX0, HZ0, HX1, HZ1)); if (!hi) { faces.forEach((f, i) => { g.use(i === 3 ? GL.dim : i === 1 ? GL.warm : GL.dark).quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, Y0), f.p(0, Y0)); }); return; }
  faces.forEach((f, i) => { const n = Math.round(f.len / 2.26); if (i === 3) { g.use(M.brickRed); g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, Y0), f.p(0, Y0)); const b = f.back(-0.2); g.use(LD.wall); g.quad(b.p(0, 0), b.p(b.len, 0), b.p(b.len, Y0), b.p(0, Y0)); return; } panes!.use(HALL).quad(f.p(0, 0.2), f.p(f.len, 0.2), f.p(f.len, Y0), f.p(0, Y0), [[0, 0], [n, 0], [n, 5], [0, 5]]); g.use(LD.joint); slab(g, f, 0, 0, f.len, 0.2, -0.1, 0.05, 'lr'); const b = f.back(-0.02); g.quad(b.p(0, 0), b.p(b.len, 0), b.p(b.len, 0.2), b.p(0, 0.2)); for (let u = 0; u <= n; u += 3) slab(g, f, (u * f.len) / n - 0.05, 0, (u * f.len) / n + 0.05, Y0, -0.35, -0.03, 'tb'); });
  g.use(LD.floor).cap(ringRect(HX0, HZ0, HX1, HZ1), 0.18); g.use(LD.ceiling); g.quad([HX0, Y0 - 0.12, HZ1], [HX0, Y0 - 0.12, HZ0], [HX1, Y0 - 0.12, HZ0], [HX1, Y0 - 0.12, HZ1]);
  // galleries along the back, a stair tower
  const zb = -9.4, bk = Face.from(HX0, zb, HX1, zb); g.use(LD.wall); g.quad(bk.p(0, 0.18), bk.p(bk.len, 0.18), bk.p(bk.len, Y0), bk.p(0, Y0)); for (let k = 0; k < 5; k++) { const y = 3.6 * k, y1 = y + 3.6; if (k) { g.use(LD.wall); slab(g, bk, 0, y - 0.35, bk.len, y, 0, 3.4, 'lr'); g.use(LD.ceiling); g.quad(bk.p(0, y - 0.36, 0), bk.p(bk.len, y - 0.36, 0), bk.p(bk.len, y - 0.36, 3.4), bk.p(0, y - 0.36, 3.4)); g.use(M.steel); slab(g, bk, 0, y + 1.02, bk.len, y + 1.08, 3.3, 3.36, 'lr'); for (let u = 1; u < bk.len; u += 1.9) slab(g, bk, u - 0.02, y, u + 0.02, y + 1.02, 3.31, 3.35, 'tb'); } for (let j = 0; j < 8; j++) { const a = (j * bk.len) / 8 + 0.5, b = ((j + 1) * bk.len) / 8 - 0.5; g.use(litGlass(((j * 3 + k * 5) % 8) / 8 + 0.3)); g.quad(bk.p(a, y + 0.5, 0.02), bk.p(b, y + 0.5, 0.02), bk.p(b, y1 - 0.7, 0.02), bk.p(a, y1 - 0.7, 0.02)); } }
  g.use(M.concrete).box(8.6, Y0 / 2, -4.1, 3.4, Y0, 5.2, 'yY'); g.use(L.panelWhite).box(-10, 0.72, 1.8, 5, 1.1, 1.2, 'y'); for (const [x, z] of [[-1.5, 6.6], [3.2, 7.2], [-6, 7.4]] as const) { g.use(M.wood).cylinder([x, 0.9, z], [x, 0.94, z], 0.45, 0.45, 9, true); g.use(M.steel).cylinder([x, 0.18, z], [x, 0.9, z], 0.04, 0.04, 5, false); }
  pod(g, hi, LD.blue, -8, 11.6, 3, 7.1, 3.3, 5); pod(g, hi, LD.amber, 5.2, 7.4, 4.2, 4.5, 2.9, 4.4);
}

function model(hi: boolean): { geo: Geo; lines?: Geo; panes?: Geo } {
  const g = new Geo(), lines = new Geo(), panes = hi ? new Geo() : undefined; box(g, hi, lines); hall(g, hi, panes); g.use(LD.column); for (const [x, z] of COLS) g.cylinder([x, 0, z], [x, Y0, z], 0.72, 0.72, hi ? 16 : 5, false); return { geo: g, lines, panes };
}

export const leslieDan: LandmarkDef = {
  id: 'leslie-dan', name: 'Leslie Dan Pharmacy Building', blurb: 'Eight storeys of laboratories stand on columns as high as a house. Two shells hang in the glass hall below, a lecture hall and a classroom, and glow in colour at night.',
  x: X, z: Z, yaw: 0, clear: [shift(ringRect(-A - 0.1, -B, A, B), X, Z)], view: { x: -72, z: 1026, yaw: 0.72 },
  build(): LandmarkBuild {
    const { geo, lines, panes } = model(true), pieces: Piece[] = [{ id: 'leslie-joints', lods: [lines!], maxDist: 280, at: [[0, 0, 0, 0]] }];
    return { geo, far: model(false).geo, pieces, panes, solid: [shift(ringRect(HX0, HZ0, HX1, HZ1), X, Z), ...COLS.map(([x, z]) => shift(ringRect(x - 0.7, z - 0.7, x + 0.7, z + 0.7), X, Z))],
      lights: [{ pos: [-8, 5, 13.5], color: [0.45, 0.7, 1], intensity: 14, range: 16 }, { pos: [14.6, 5, 4], color: [1, 0.66, 0.4], intensity: 14, range: 16 }, { pos: [8, 4.5, 14], color: [1, 0.84, 0.62], intensity: 12, range: 14 }] };
  },
};
