/**
 * The streets below the railway at Union Station: York, Bay, Yonge and Lower Simcoe. Deck, pavements and bare walls come from ground.ts, this adds
 * what makes them these four streets, after photographs (docs/credits/underpass.md): the rows of arches in the middle of the road, the girders over
 * the way in, the lamps that burn by day too, the glass front of the station beside the pavement, the round columns of Lower Simcoe.
 * Nothing of it stands on a lane or in the way of people: `bun tools/data/lane-clear.ts --under` looks at it as well.
 */
import { CURB_H } from '../shared/geo-ref.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { Geo, type V2 } from '../core/geo.ts';
import { defineMaterial, Emit, M } from '../core/materials.ts';
import { PrimKind, primFlags, type PrimList } from '../render/bvh.ts';
import { LightList } from './lights.ts';
import { downtown } from '../shared/sheets.ts';
import { railGirders } from './rail-girders.ts';

type Line = readonly (readonly [z: number, x: number])[];
/** `glazed`: arches at the kerb with window frames, behind them the way into the station; `blind`: arches on the wall; `columns`: round columns at the kerb. */
type Side = 'glazed' | 'blind' | 'columns';
interface Street { id: string; /** a point below the bridge */ at: V2; /** Middle between the innermost lanes, where a row of arches divides the road. */ row?: Line; /** The same where there is only a low paved strip. */ strip?: Line; west: Side; east: Side; beams: boolean; edge: 'steel' | 'brackets' | 'smooth'; lamp: 'amber' | 'pale'; round?: boolean }

const STREETS: Street[] = downtown<Street>([
  { id: 'York', at: [-167, 288], row: [[236, -167.02], [270, -167.12], [310, -167.24], [342, -167.34]], west: 'blind', east: 'glazed', beams: true, edge: 'steel', lamp: 'amber' },
  { id: 'Bay', at: [114, 288], row: [[236, 113.62], [270, 113.86], [310, 114.12], [339, 114.33]], west: 'glazed', east: 'blind', beams: true, edge: 'steel', lamp: 'amber' },
  { id: 'Yonge', at: [310, 300], row: [[262, 309.42], [285, 309.55], [315, 309.7], [338, 309.84]], west: 'blind', east: 'blind', beams: false, edge: 'brackets', lamp: 'pale', round: true },
  { id: 'Lower Simcoe', at: [-380, 280], strip: [[246, -378.92], [260, -379.11], [290, -379.15], [307, -379.16]], west: 'columns', east: 'columns', beams: false, edge: 'smooth', lamp: 'pale' },
]);

const inside = (name: string, color: [number, number, number], rough: number, more: object = {}): number => defineMaterial(`underpass.${name}`, { color, rough, noSnow: true, ...more });
const S = {
  concrete: inside('concrete', [0.5, 0.485, 0.45], 0.88, { tex: 'concrete_wall' }), pale: inside('pale', [0.63, 0.625, 0.6], 0.86, { tex: 'concrete_wall' }), stained: inside('stained', [0.38, 0.355, 0.315], 0.92, { tex: 'concrete_wall' }), painted: inside('painted', [0.33, 0.34, 0.31], 0.7, { tex: 'concrete_wall' }),
  white: inside('white', [0.72, 0.735, 0.72], 0.62, { tex: 'concrete_wall' }), girder: inside('girder', [0.4, 0.42, 0.43], 0.5, { metal: 0.15 }), beam: inside('beam', [0.085, 0.08, 0.075], 0.55, { metal: 0.25 }), slats: inside('slats', [0.4, 0.3, 0.23], 0.85, { tex: 'wood_planks' }), post: inside('post', [0.1, 0.2, 0.22], 0.5), dark: inside('dark', [0.03, 0.03, 0.033], 0.45), pipe: inside('pipe', [0.46, 0.47, 0.47], 0.45, { metal: 0.5 }),
  amber: inside('amber', [0.85, 0.62, 0.3], 0.4, { emissive: [1, 0.62, 0.2], emit: 9, channel: Emit.Always }), day: inside('day', [0.88, 0.9, 0.82], 0.4, { emissive: [0.95, 1, 0.84], emit: 9, channel: Emit.Always }), strip: inside('strip', [0.9, 0.9, 0.88], 0.4, { emissive: [1, 0.97, 0.91], emit: 7, channel: Emit.Always }),
  frame: inside('frame', [0.55, 0.56, 0.56], 0.4, { metal: 0.45 }), panel: inside('panel', [0.5, 0.485, 0.45], 0.5), lit: inside('lit', [0.72, 0.7, 0.65], 0.35, { emissive: [1, 0.95, 0.85], emit: 0.3, channel: Emit.Always }), sign: inside('sign', [0.8, 0.81, 0.79], 0.4, { emissive: [1, 1, 0.97], emit: 0.6, channel: Emit.Always }), green: inside('green', [0.2, 0.46, 0.2], 0.5),
  yellow: inside('yellow', [0.93, 0.6, 0.05], 0.5), black: inside('mural', [0.022, 0.022, 0.026], 0.6), chalk: inside('chalk', [0.72, 0.7, 0.64], 0.8), rust: inside('rust', [0.4, 0.2, 0.13], 0.8), teal: inside('teal', [0.12, 0.38, 0.4], 0.8),
  soot: inside('soot', [0.17, 0.16, 0.145], 0.9, { tex: 'concrete_wall' }), grimy: inside('grimy', [0.3, 0.29, 0.265], 0.85, { tex: 'concrete_wall' }), smooth: inside('smooth', [0.5, 0.5, 0.485], 0.4, { tex: 'concrete_wall' }),
};
const LODS = 3, TILE = 34;
export const UNDERPASS_LODS = { lodDist: [60, 170], maxDist: 900, shadow: 120 };
/** Underside of the bridges (decks in streets.json: top 5.5, 1.2 thick) and of the girders below it. */
const ROOF = 4.3, CLEAR = 4.1, TOP = 6;

/** Adds `o`, turned about the vertical and moved. The same as Geo.append, which is too slow for thousands of small parts. */
function stamp(g: Geo, o: Geo, x: number, y: number, z: number, yaw: number): void {
  const c = Math.cos(yaw), s = Math.sin(yaw), base = g.more(o.vertexCount), { pos: P, nrm: N, idx: I } = o, { pos, nrm } = g; for (let i = 0, j = base * 3; i < P.length; i += 3, j += 3) { pos[j] = x + c * P[i]! + s * P[i + 2]!; pos[j + 1] = y + P[i + 1]!; pos[j + 2] = z - s * P[i]! + c * P[i + 2]!; nrm[j] = c * N[i]! + s * N[i + 2]!; nrm[j + 1] = N[i + 1]!; nrm[j + 2] = -s * N[i]! + c * N[i + 2]!; }
  g.uv.set(o.uv, base * 2); g.mat.set(o.mat, base); for (let i = 0; i < I.length; i += 3) g.tri(base + I[i]!, base + I[i + 1]!, base + I[i + 2]!);
}
// ---- parts, one per level of detail. Their front looks along +x, the street runs along z ----
const each = (make: (g: Geo, lod: number) => void): Geo[] => Array.from({ length: LODS }, (_, lod) => { const g = new Geo(); make(g, lod); return g; });
interface Arch { t: number; w: number; open: number; spring: number; crown: number; body: number; low?: number; back?: boolean }

const pier = (a: Arch): Geo[] => each((g, lod) => {
  const skip = a.back === false ? 'xyY' : 'yY', block = (y0: number, y1: number, w: number, t: number, sharp = lod > 0) => { const x = a.back === false ? (t - a.t) / 2 : 0; if (sharp) g.box(x, (y0 + y1) / 2, 0, t, y1 - y0, w, y1 >= ROOF ? skip : 'y'); else g.bevelBox(x, (y0 + y1) / 2, 0, t, y1 - y0, w, 0.025); }, low = a.low === undefined ? 0 : 1.5;
  if (low) { g.use(a.low!); block(0, low, a.w, a.t); } g.use(a.body); block(low, a.spring, a.w, a.t); block(a.spring, ROOF, a.w, a.t, true);
  if (lod === 2) return; g.use(a.low ?? a.body); block(0, 0.42, a.w + 0.12, a.t + 0.12); g.use(a.body); block(a.spring - 0.1, a.spring + 0.08, a.w + 0.1, a.t + 0.1);
  if (lod === 0 && a.w > 0.9) for (const s of a.back === false ? [1] : [1, -1]) g.bevelBox(s * (a.t / 2 + 0.01), 1.55, 0, 0.06, 1.45, a.w - 0.5, 0.025);
});
/** Wall over the opening between two piers, with the underside of the arch. */
const arch = (a: Arch): Geo[] => each((g, lod) => {
  const n = [12, 6, 3][lod]!, h = a.open / 2, f = a.crown - a.spring, R = (h * h + f * f) / (2 * f), cy = a.crown - R, y = (z: number) => cy + Math.sqrt(Math.max(0, R * R - z * z)), x = a.t / 2; g.use(a.body);
  for (let k = 0; k < n; k++) {
    const z0 = -h + (a.open * k) / n, z1 = -h + (a.open * (k + 1)) / n, y0 = y(z0), y1 = y(z1); g.quad([x, y1, z1], [x, y0, z0], [x, ROOF, z0], [x, ROOF, z1], [[-z1, y1], [-z0, y0], [-z0, ROOF], [-z1, ROOF]]); if (a.back !== false) g.quad([-x, y0, z0], [-x, y1, z1], [-x, ROOF, z1], [-x, ROOF, z0], [[z0, y0], [z1, y1], [z1, ROOF], [z0, ROOF]]);
    if (lod < 2) g.quad([-x, y0, z0], [x, y0, z0], [x, y1, z1], [-x, y1, z1]); if (lod === 0) for (const s of a.back === false ? [1] : [1, -1]) { const p = s * (x + 0.03), e = 0.16; if (s > 0) g.quad([p, y1, z1], [p, y0, z0], [p, y0 + e, z0], [p, y1 + e, z1]); else g.quad([p, y0, z0], [p, y1, z1], [p, y1 + e, z1], [p, y0 + e, z0]); }
  }
});
/** Low wall and window frames in an opening. The panes themselves are left out: they are clean, and one looks through. */
const glazing = (a: Arch): Geo[] => each((g, lod) => {
  const h = a.open / 2, f = a.crown - a.spring, R = (h * h + f * f) / (2 * f), cy = a.crown - R, y = (z: number) => cy + Math.sqrt(Math.max(0, R * R - z * z)), d = 0.09, w = 0.07; g.use(a.body).box(0, 0.36, 0, 0.42, 0.72, a.open, 'yzZ'); if (lod === 2) return; g.use(S.frame);
  for (const z of [-h + w / 2, -h / 3, h / 3, h - w / 2]) g.box(0, (0.72 + y(z)) / 2, z, d, y(z) - 0.72, w, 'yY'); for (const q of [0.76, 1.72, a.spring]) g.box(0, q, 0, d, w, a.open, 'zZ');
});
const lantern = (lens: number, round = false): Geo[] => each((g, lod) => {
  if (round) { if (lod < 2) g.use(S.dark).cylinder([0, 0, 0], [0.07, 0, 0], 0.2, 0.2, lod ? 8 : 16); g.use(lens).cylinder([0.05, 0, 0], [0.15, 0, 0], 0.16, 0.13, lod ? 7 : 14, 'top'); if (!lod) g.use(S.dark).box(0.16, 0, 0, 0.012, 0.34, 0.014).box(0.16, 0, 0, 0.012, 0.014, 0.34); return; }
  if (lod < 2) g.use(S.dark).box(0.07, 0, 0, 0.14, 0.52, 0.36, 'x').box(0.1, 0.275, 0, 0.24, 0.03, 0.42); g.use(lens).box(0.15, 0, 0, 0.06, 0.42, 0.27, 'x'); if (!lod) g.use(S.dark).box(0.186, 0, 0, 0.012, 0.42, 0.02).box(0.186, 0, 0, 0.012, 0.02, 0.27);
});
/** Three and a half metres of the station's front beside the pavement: doors below, lit panes and a sign above. */
const FRONT = 3.5, front = (doors: boolean): Geo[] => each((g, lod) => {
  const lo = CURB_H, hi = 3.86, w = FRONT; g.use(S.panel).box(0.04, (lo + hi) / 2, 0, 0.08, hi - lo, w, 'xyzZ'); g.use(S.lit).box(0.09, 3.5, 0, 0.02, 0.58, w - 0.1, 'xyYzZ'); if (doors) g.use(S.lit).box(0.09, 1.25, 0, 0.02, 2.06, 1.84, 'xyYzZ'); if (lod === 2) return;
  g.use(S.frame).box(0.09, (lo + hi) / 2, -w / 2, 0.14, hi - lo, 0.08, 'xy'); for (const y of [2.42, 3.14, hi - 0.04]) g.box(0.09, y, 0, 0.14, 0.08, w, 'xzZ'); if (!doors) { g.box(0.09, 0.32, 0, 0.12, 0.34, w, 'xyzZ'); g.box(0.085, 1.4, 0, 0.09, 1.9, 0.05, 'xyY'); return; }
  for (const z of [-0.95, -0.04, 0.04, 0.95]) g.box(0.1, 1.27, z, 0.12, 2.26, 0.075, 'xy'); g.box(0.1, 0.26, 0, 0.12, 0.22, 1.9, 'xy').box(0.1, 1.18, 0, 0.11, 0.06, 1.9, 'xy'); g.use(S.sign).box(0.13, 2.78, 0, 0.03, 0.5, 1.5, 'x'); g.use(S.green).box(0.15, 2.57, 0, 0.012, 0.07, 1.5, 'x');
  if (!lod) for (const s of [1, -1]) { g.use(M.steel).cylinder([0.2, 0.95, s * 0.13], [0.2, 1.42, s * 0.13], 0.014, 0.014, 7); g.use(S.dark).box(0.165, 1.55, s * 0.5, 0.004, 0.2, 0.32, 'x'); }
});
const strip = each((g, lod) => { g.use(S.strip).box(0, 0, 0, 2.3, 0.05, 0.075, 'Y'); if (lod === 2) return; g.use(S.frame).box(0, 0.045, 0, 2.32, 0.04, 0.09); for (const s of [-0.9, 0.9]) g.use(S.dark).box(s, 0.37, 0, 0.012, 0.64, 0.012, 'yY'); });
const column = each((g, lod) => { if (lod === 2) { g.use(S.white).cylinder([0, 0, 0], [0, 3.35, 0], 0.5, 0.5, 8, false); return; } g.use(S.white).lathe(0, 0, [[0.5, 0], [0.5, 3.1], [0.5, 3.1], [0.52, 3.16], [0.6, 3.36]], lod ? 14 : 28); });
/** Concrete barrier between cars and people at Lower Simcoe, one metre long. */
const barrier = each((g, lod) => { const p: V2[] = lod === 2 ? [[0.3, 0], [0.12, 0.86], [-0.12, 0.86], [-0.3, 0]] : [[0.31, 0], [0.31, 0.09], [0.17, 0.34], [0.11, 0.86], [-0.11, 0.86], [-0.17, 0.34], [-0.31, 0.09], [-0.31, 0]]; g.use(S.pale); for (let k = 0; k + 1 < p.length; k++) { const [x0, y0] = p[k]!, [x1, y1] = p[k + 1]!; g.quad([x0, y0, 0.5], [x0, y0, -0.5], [x1, y1, -0.5], [x1, y1, 0.5]); if (lod < 2) g.face3([0, 0, 0.5], [x0, y0, 0.5], [x1, y1, 0.5]).face3([0, 0, -0.5], [x1, y1, -0.5], [x0, y0, -0.5]); } });
const lampRow = (burns: boolean): Geo[] => each((g, lod) => { g.use(burns ? S.day : S.girder).box(0.05, 0, 0, 0.05, 0.24, lod === 2 ? 0.4 : 0.46, 'x'); if (lod < 2) g.use(S.dark).box(0.02, 0, 0, 0.05, 0.34, 1.02, 'xzZ'); });
/** A dark panel with a drawing on it; which one follows from its number. */
const mural = (no: number): Geo[] => each((g, lod) => {
  g.use(S.pale).box(0.03, 1.72, 0, 0.06, 2.46, 4.06, 'x').use(S.black).box(0.065, 1.72, 0, 0.02, 2.26, 3.86, 'x'); if (lod === 2) return; const ink = [S.chalk, S.rust, S.teal, S.chalk];
  for (let k = 0; k < 7; k++) { const t = no * 7 + k, r = (q: number) => { const s = Math.sin(t * 12.9898 + q * 78.233) * 43758.5453; return s - Math.floor(s); }, z = -1.6 + 3.2 * r(1), y = 1.0 + 1.4 * r(2), n = 5 + Math.floor(r(3) * 5), R = 0.2 + 0.36 * r(4); g.use(ink[Math.floor(r(5) * 4)]!);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + r(6), q = (rr: number, da: number): [number, number, number] => [0.079 + k * 5e-4, Math.max(0.64, Math.min(2.8, y + Math.sin(a + da) * rr)), Math.max(-1.88, Math.min(1.88, z + Math.cos(a + da) * rr))]; g.quad(q(R, 0.16), q(R * 0.62, 0), q(R * 0.2, 0.05), q(R * 0.62, 0.34)); g.quad(q(R * 0.62, 0.34), q(R * 0.2, 0.05), q(R * 0.62, 0), q(R, 0.16)); } }
});
/** Yellow board with the clear height, seen from outside. */
const CHARS: Record<string, [number, number, number, number][]> = { '4': [[-0.05, 0.04, 0.034, 0.15], [0, -0.03, 0.14, 0.034], [0.045, 0, 0.034, 0.26]], '1': [[0, 0, 0.036, 0.26]], '5': [[0, 0.113, 0.13, 0.034], [-0.05, 0.06, 0.034, 0.12], [0, 0, 0.13, 0.034], [0.05, -0.06, 0.034, 0.12], [0, -0.113, 0.13, 0.034]], '6': [[0, 0.113, 0.13, 0.034], [-0.05, 0, 0.034, 0.24], [0, 0, 0.13, 0.034], [0.05, -0.06, 0.034, 0.12], [0, -0.113, 0.13, 0.034]], '.': [[0, -0.113, 0.036, 0.036]], m: [[-0.065, -0.06, 0.03, 0.14], [0, -0.06, 0.03, 0.14], [0.065, -0.06, 0.03, 0.14], [0, -0.005, 0.16, 0.03]] };
function board(g: Geo, z: number, x: number, y: number, lod: number, text: string): void {
  g.use(S.dark).box(x + 0.02, y, z, 0.04, 0.7, 1.06, 'x').use(S.yellow).box(x + 0.045, y, z, 0.012, 0.62, 0.98, 'x'); if (lod === 2) return; g.use(S.dark); const wide: Record<string, number> = { '.': 0.07, '1': 0.1, m: 0.2 }, f = x + 0.055; let total = 0; for (const c of text) total += wide[c] ?? 0.18; let at = -total / 2;
  for (const c of text) { const w = wide[c] ?? 0.18; for (const [r, u, a, b] of CHARS[c] ?? []) g.box(f, y + 0.11 + u, z - (at + w / 2 + r), 0.01, b, a, 'x'); at += w; }
  g.box(f, y - 0.1, z, 0.01, 0.08, 0.08, 'x').face3([f + 0.005, y - 0.13, z + 0.14], [f + 0.005, y - 0.26, z], [f + 0.005, y - 0.13, z - 0.14]);
}
/** The edge of a bridge over the way in, `L` metres long, front along +x. */
function fascia(g: Geo, L: number, lod: number, kind: Street['edge']): void {
  const row = (step: number, f: (z: number) => void) => { const n = Math.max(1, Math.round(L / step)); for (let k = 0; k <= n; k++) f(-L / 2 + 0.05 + ((L - 0.1) * k) / n); }, fence = (post: number, step: number) => { if (lod === 0) { g.use(S.slats); const n = Math.round(L / 0.2); for (let k = 0; k < n; k++) g.box(0.06, TOP + 0.4, -L / 2 + (k + 0.5) * (L / n), 0.03, 0.72, 0.15, 'y'); g.use(post).box(0.1, TOP + 0.14, 0, 0.05, 0.06, L).box(0.1, TOP + 0.66, 0, 0.05, 0.06, L); } else g.use(S.slats).box(0.06, TOP + 0.38, 0, 0.04, 0.76, L, 'y'); if (lod < 2) row(step, (z) => { g.use(post).box(0.14, TOP + 0.36, z, 0.1, 0.92, 0.1); }); };
  if (kind === 'steel') {
    g.use(S.stained).box(0.17, 5.56, 0, 0.34, 0.92, L, 'x').box(0.2, 5.98, 0, 0.42, 0.1, L); g.use(S.girder).box(0.05, 4.57, 0, 0.1, 0.94, L, 'x').box(0.15, CLEAR + 0.02, 0, 0.3, 0.045, L).box(0.15, 5.06, 0, 0.3, 0.045, L); if (lod < 2) row(1.7, (z) => { g.use(S.girder).box(0.18, 4.58, z, 0.2, 0.9, 0.025, 'xyY'); }); fence(S.post, 2.5);
  } else if (kind === 'brackets') {
    g.use(S.concrete).box(0.07, 4.7, 0, 0.14, 1.3, L, 'x').use(S.pale).box(0.12, 4.17, 0, 0.24, 0.24, L, 'x').box(0.12, 5.2, 0, 0.24, 0.2, L, 'x').box(0.38, 5.41, 0, 0.76, 0.22, L, 'x'); g.use(S.stained).box(0.2, 5.77, 0, 0.4, 0.5, L, 'x');
    row(4.4, (z) => { const n = [8, 4, 2][lod]!, w = 0.17, p = (k: number): V2 => { const a = (k / n) * 1.5708; return [0.24 + 0.46 * (1 - Math.cos(a)), 4.42 + 0.88 * Math.sin(a)]; }; g.use(S.pale); for (let k = 0; k < n; k++) { const [x0, y0] = p(k), [x1, y1] = p(k + 1); g.quad([x0, y0, z + w], [x0, y0, z - w], [x1, y1, z - w], [x1, y1, z + w]).quad([0.1, y0, z + w], [x0, y0, z + w], [x1, y1, z + w], [0.1, y1, z + w]).quad([x0, y0, z - w], [0.1, y0, z - w], [0.1, y1, z - w], [x1, y1, z - w]); } g.box(0.17, 4.32, z, 0.16, 0.2, w * 2, 'xY'); });
    g.use(S.pipe).cylinder([0.6, 5.7, -L / 2 + 0.1], [0.6, 5.7, L / 2 - 0.1], 0.1, 0.1, [12, 8, 5][lod], lod < 2); if (lod < 2) row(3.1, (z) => { g.use(S.rust).cylinder([0.6, 5.7, z - 0.07], [0.6, 5.7, z + 0.07], 0.115, 0.115, lod ? 8 : 12, false); }); fence(S.dark, 3);
  } else {
    g.use(S.pale).box(0.15, 4.84, 0, 0.3, 1.46, L, 'x').box(0.2, 5.8, 0, 0.4, 0.42, L, 'x'); if (lod === 2) { g.use(S.dark).box(0.2, TOP + 1, 0, 0.05, 0.06, L); return; } g.use(S.dark).box(0.2, TOP + 1.02, 0, 0.06, 0.06, L).box(0.2, TOP + 0.12, 0, 0.05, 0.05, L); row(2.4, (z) => { g.box(0.2, TOP + 0.5, z, 0.07, 1.04, 0.07, 'y'); }); if (!lod) row(0.15, (z) => { g.box(0.2, TOP + 0.56, z, 0.018, 0.88, 0.018, 'yY'); });
  }
}

export interface UnderpassTile { x: number; z: number; lods: Geo[] }
/** Everything below the four bridges. */
export class Underpasses {
  readonly tiles: UnderpassTile[] = []; /** Outlines nobody walks through, counter-clockwise from above. */ readonly rings: number[][] = []; readonly columns: [number, number, number][] = [];
  private readonly blocks: [x: number, z: number, yaw: number, halfX: number, halfZ: number, y0: number, y1: number, mat: number][] = []; private readonly lamps = new LightList(); private near: number[] = []; private from: [number, number] = [1e9, 0];

  constructor(s: Pick<StreetsFile, 'decks' | 'road'>) { for (const q of STREETS) this.build(s, q); this.tiles.push(...railGirders(s)); }

  private build(s: Pick<StreetsFile, 'decks' | 'road'>, q: Street): void {
    const cuts = (r: readonly number[], v: number, a: 0 | 1): number[] => { const o: number[] = []; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const p = r[k + a]!, t = r[i + a]!; if (p > v !== t > v) o.push(r[k + 1 - a]! + ((r[i + 1 - a]! - r[k + 1 - a]!) * (v - p)) / (t - p)); } return o.sort((m, n) => m - n); };
    const deck = s.decks.find((d) => { if (d.kind !== 'rail' || d.thickness > d.top - 1) return false; const c = cuts(d.poly.outer, q.at[1], 1); return c.length > 1 && c[0]! < q.at[0] && c[c.length - 1]! > q.at[0]; }); if (!deck) return;
    const ring = deck.poly.outer, zs = ring.filter((_, i) => i % 2 === 1), zMin = Math.min(...zs), zMax = Math.max(...zs), mine: UnderpassTile[] = [], along = (l: Line, z: number): number => { let k = 1; while (k < l.length - 1 && l[k]![0] < z) k++; const [z0, x0] = l[k - 1]!, [z1, x1] = l[k]!; return x0 + ((x1 - x0) * (z - z0)) / (z1 - z0); };
    const N = 14, at = Array.from({ length: N + 1 }, (_, k) => zMin + 7 + ((zMax - zMin - 14) * k) / N);
    /** Where the edges of the roadways cross those lines: per outline and line. One pass over the whole city, so it has to be short. */
    const roads = s.road.map((p) => { const xs: number[][] = at.map(() => []); for (const r of [p.outer, ...(p.holes ?? [])]) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const a = r[k + 1]!, b = r[i + 1]!; if ((a < zMin && b < zMin) || (a > zMax && b > zMax)) continue; for (let j = 0; j <= N; j++) if (a > at[j]! !== b > at[j]!) xs[j]!.push(r[k]! + ((r[i]! - r[k]!) * (at[j]! - a)) / (b - a)); } return xs.map((x) => x.sort((m, n) => m - n)); });
    /** Walls and kerbs, every few metres. */
    const wall: [Line, Line] = [[], []], kerb: [Line, Line] = [[], []], put2 = (l: Line, z: number, x: number) => (l as [number, number][]).push([z, x]);
    for (let k = 0; k <= N; k++) {
      const z = at[k]!, c = cuts(ring, z, 1); put2(wall[0], z, c[0]!); put2(wall[1], z, c[c.length - 1]!); let a = q.at[0], b = q.at[0];
      const spans: [number, number][] = []; for (const r of roads) { const x = r[k]!; for (let i = 0; i + 1 < x.length; i += 2) if (x[i + 1]! > c[0]! - 1 && x[i]! < c[c.length - 1]! + 1) spans.push([x[i]!, x[i + 1]!]); }
      for (let go = true; go; ) { go = false; for (const [m, o] of spans) { if (m < a - 1e-6 && o > a - 0.3) { a = m; go = true; } if (o > b + 1e-6 && m < b + 0.3) { b = o; go = true; } } } put2(kerb[0], z, a); put2(kerb[1], z, b);
    }
    const reach = (x: number): [number, number] => { const c = cuts(ring, x, 0); return [c[0]!, c[c.length - 1]!]; };
    const tile = (z: number): UnderpassTile => { const n = Math.max(1, Math.round((zMax - zMin) / TILE)), k = Math.max(0, Math.min(n - 1, Math.floor(((z - zMin) / (zMax - zMin)) * n))); return (mine[k] ??= { x: Math.round(q.at[0]), z: Math.round(zMin + ((k + 0.5) * (zMax - zMin)) / n), lods: [new Geo(), new Geo(), new Geo()] }); };
    const add = (part: Geo[], x: number, y: number, z: number, yaw: number): void => { const t = tile(z); t.lods.forEach((g, lod) => stamp(g, part[lod]!, x - t.x, y, z - t.z, yaw)); };
    /** Direction of a line, so that +x of a part looks east (or west with `turn`). */
    const yawOf = (l: Line, z: number, turn: boolean): number => Math.atan2(along(l, z + 1) - along(l, z - 1), 2) + (turn ? Math.PI : 0);
    const light = (x: number, y: number, z: number, color: [number, number, number], intensity: number, range: number) => { this.lamps.add([{ pos: [x, y, z], color, intensity, range }], 0, 0, 0, 0); }, AMBER: [number, number, number] = [1, 0.7, 0.34], DAY: [number, number, number] = [0.96, 1, 0.88], tone = q.lamp === 'amber' ? AMBER : DAY;
    const solid = (l: Line, za: number, zb: number, dx: number, half: number) => { const a = along(l, za) + dx, b = along(l, zb) + dx; this.rings.push([a - half, za, b - half, zb, b + half, zb, a + half, za]); };

    /** Piers and arches along a line that runs at `dx` beside `l`. */
    const arches = (l: Line, dx: number, a: Omit<Arch, 'open'>, pitch: number, turn: boolean, glazed: boolean, both: boolean, lens: Geo[] | null, tall: number, shine = tone): void => {
      const mid = along(l, q.at[1]) + dx, [n0, n1] = reach(Math.max(ring.reduce((m, v, i) => (i % 2 ? m : Math.min(m, v)), 1e9) + 1.3, Math.min(ring.reduce((m, v, i) => (i % 2 ? m : Math.max(m, v)), -1e9) - 1.3, mid))), z0 = n0 + a.w / 2 + 0.05, z1 = n1 - a.w / 2 - 0.05, n = Math.round((z1 - z0) / pitch), p = (z1 - z0) / n, full: Arch = { ...a, open: p - a.w }, piers = pier(full), over = arch(full), panes = glazed ? glazing(full) : null;
      for (let k = 0; k <= n; k++) {
        const z = z0 + k * p, x = along(l, z) + dx, yaw = yawOf(l, z, turn), side = turn ? -1 : 1; add(piers, x, 0, z, yaw); if (a.back !== false) { this.blocks.push([x, z, yaw, a.t / 2, a.w / 2, 0, ROOF, a.body]); solid(l, z - a.w / 2, z + a.w / 2, dx, a.t / 2 + 0.05); }
        if (lens) { add(lens, x + (side * a.t) / 2, tall, z, yaw); if (both) add(lens, x - (side * a.t) / 2, tall, z, yaw + Math.PI); if (k % 2 === 0) { light(x + side * (a.t / 2 + 0.55), tall, z, shine, 5, 11.5); if (both) light(x - side * (a.t / 2 + 0.55), tall, z, shine, 5, 11.5); } }
        if (k === n) break; const c = z + p / 2, cx = along(l, c) + dx, cy = yawOf(l, c, turn); add(over, cx, 0, c, cy); if (a.back !== false) this.blocks.push([cx, c, cy, a.t / 2, full.open / 2, (a.spring + a.crown) / 2 + 0.2, ROOF, a.body]); if (panes) { add(panes, cx, 0, c, cy); solid(l, z + a.w / 2, z + p - a.w / 2, dx, 0.2); }
      }
    };
    const lamp = lantern(q.lamp === 'amber' ? S.amber : S.day), roundLamp = lantern(S.amber, true);
    if (q.row) { // the arches between the two directions, on a low kerb of their own
      arches(q.row, 0, { t: q.beams ? 0.6 : 0.7, w: q.edge === 'brackets' ? 1.9 : 1.5, spring: 2.5, crown: 3.35, body: S.concrete }, q.edge === 'brackets' ? 4.9 : 5.3, false, false, true, lamp, 3.74);
      const [a, b] = reach(along(q.row, q.at[1])); for (let z = a - 1.2, n = Math.ceil((b - a + 2.4) / 6), k = 0, h = (b - a + 2.4) / n; k < n; k++, z += h) add(each((g) => { g.use(S.pale).box(0, 0.09, 0, 1.02, 0.18, h, 'y'); }), along(q.row, z + h / 2), 0, z + h / 2, yawOf(q.row, z + h / 2, false));
    }
    if (q.strip) for (let k = 0, l = q.strip, a = l[0]![0], n = 8, h = (l[l.length - 1]![0] - a) / n; k < n; k++) { const z = a + (k + 0.5) * h; add(each((g, lod) => { g.use(S.pale); for (const s of lod === 2 ? [0] : [-0.36, 0.36]) g.box(s, 0.08, 0, lod === 2 ? 0.84 : 0.12, 0.16, h, 'y'); if (lod < 2) g.use(M.brickBuff).box(0, 0.07, 0, 0.62, 0.15, h, 'xXyzZ'); }), along(l, z), 0, z, yawOf(l, z, false)); }
    ([['west', 0], ['east', 1]] as const).forEach(([name, i]) => {
      const kind = q[name], turn = i === 1, out = turn ? -1 : 1, W = wall[i], K = kerb[i];
      if (kind === 'blind') { arches(W, out * 0.15, { t: 0.28, w: 1.2, spring: 2.45, crown: 3.3, body: S.concrete, low: S.painted, back: false }, 5.3, turn, false, false, q.round ? roundLamp : lamp, 3.62, q.round ? AMBER : tone); return; }
      if (kind === 'glazed') {
        arches(K, -out * 0.62, { t: 0.72, w: 1.35, spring: 2.5, crown: 3.45, body: S.concrete }, 5.3, turn, true, false, lamp, 3.66); const [a, b] = reach(along(W, q.at[1]) + out * 0.4), n = Math.floor((b - a - 2) / FRONT), from = (a + b - n * FRONT) / 2, open = front(true), shut = front(false);
        for (let k = 0; k < n; k++) { const z = from + (k + 0.5) * FRONT; add(k % 3 === 1 ? open : shut, along(W, z) + out * 0.02, 0, z, yawOf(W, z, turn)); }
        for (let z = a + 3, k = 0; z < b - 2; z += 4.6, k++) { const x = (along(W, z) + along(K, z) - out * 0.9) / 2; add(strip, x, 3.55, z, yawOf(W, z, turn)); if (k % 2 === 0) light(x, 3.4, z, [1, 0.95, 0.86], 4.2, 9.5); }
        return;
      }
      // Lower Simcoe: round columns behind a barrier, a beam with shallow arches on them, a row of lamps along the road
      const [a, b] = reach(along(K, q.at[1])), z0 = a + 1.2, z1 = b - 1.2, n = Math.round((z1 - z0) / 6.6), p = (z1 - z0) / n, dx = -out * 0.7, beam: Arch = { t: 0.95, w: 0.95, open: p - 0.95, spring: 3.3, crown: 3.86, body: S.white }, over = arch(beam), lit = lampRow(true), out0 = lampRow(false), head = each((g) => { g.use(S.white).box(0, 3.82, 0, 0.95, 0.96, 0.95, 'yY'); });
      for (let k = 0; k <= n; k++) {
        const z = z0 + k * p, x = along(K, z) + dx, yaw = yawOf(K, z, turn); add(column, x, 0, z, yaw); add(head, x, 0, z, yaw); this.columns.push([x, z, 0.55]); this.blocks.push([x, z, yaw, 0.44, 0.44, 0, 3.3, S.white]); if (k === n) break;
        const c = z + p / 2; add(over, along(K, c) + dx, 0, c, yawOf(K, c, turn)); this.blocks.push([along(K, c) + dx, c, yawOf(K, c, turn), 0.47, p / 2, 3.7, ROOF, S.white]); for (let t = 0, m = Math.ceil(p - 1), h = (p - 1) / m; t < m; t++) { const v = z + 0.5 + (t + 0.5) * h; add(barrier, along(K, v) + dx, 0, v, yawOf(K, v, turn)); } solid(K, z + 0.4, z + p - 0.4, dx, 0.24);
      }
      for (let z = z0 - 0.4, k = 0; z < z1 + 0.4; z += 1.02, k++) { add(Math.sin(k * 12.9898 + i * 78.233 + 1) > (z < q.at[1] ? -0.75 : -0.1) ? lit : out0, along(K, z) + dx + out * 0.48, 4.08, z, yawOf(K, z, turn)); if (k % 6 === 3) light(along(K, z) + dx + out * 1.3, 3.9, z, DAY, 6, 12); }
      const face = each((g, lod) => { g.use(S.white).box(0.02, 2.15, 0, 0.04, ROOF, 5.6, 'xyYzZ'); if (lod < 2) g.use(S.pale).box(0.05, 0.24, 0, 0.06, 0.18, 5.6, 'xyzZ'); }), spot = each((g, lod) => { g.use(S.strip).cylinder([0, -0.05, 0], [0, 0, 0], 0.12, 0.15, lod ? 7 : 14, 'bottom'); }), m = Math.floor((b - a) / 5.6), from = (a + b - m * 5.6) / 2;
      for (let k = 0; k < m; k++) { const z = from + (k + 0.5) * 5.6, x = along(W, z), yaw = yawOf(W, z, turn); add(face, x + out * 0.02, 0, z, yaw); add(mural(k * 2 + i), x + out * 0.06, 0, z, yaw); const mx = (x + along(K, z) - out * 1.2) / 2; add(spot, mx, ROOF - 0.01, z, 0); if (k % 2 === 0) light(mx, 3.9, z, [1, 0.94, 0.82], 3.6, 9); }
    });
    if (q.beams) for (let z = zMin + 1; z < zMax - 0.6; z += 1.3) { const c = cuts(ring, z, 1), t = tile(z), a = c[0]!, b = c[c.length - 1]!; if (b - a < 20) continue; t.lods.forEach((g, lod) => { if (lod < 2) g.use(S.beam).box((a + b) / 2 - t.x, (CLEAR + ROOF) / 2, z - t.z, b - a, ROOF - CLEAR, 0.24, 'xXY'); }); }
    { const t = tile((zMin + zMax) / 2), y = ROOF - 0.012, own = ring.map((v, i) => v - (i % 2 ? t.z : t.x)); for (const g of t.lods) g.use(q.beams ? S.soot : q.edge === 'smooth' ? S.smooth : S.grimy).extrude(own, y, y + 0.004, { top: false, sides: false, bottom: true }); }
    // the edges of the bridge that no embankment adjoins
    const m = ring.length / 2; let signs = 0; for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, x0 = ring[i * 2]!, z0 = ring[i * 2 + 1]!, x1 = ring[j * 2]!, z1 = ring[j * 2 + 1]!, L = Math.hypot(x1 - x0, z1 - z0); if (Math.abs(x1 - x0) < Math.abs(z1 - z0)) continue; const nx = -(z1 - z0) / L, nz = (x1 - x0) / L, yaw = Math.atan2(-nz, nx), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = tile(cz), high = !(signs & (nz > 0 ? 1 : 2)) && L > 13.5; if (high) signs |= nz > 0 ? 1 : 2;
      t.lods.forEach((g, lod) => { const f = new Geo(); fascia(f, L, lod, q.edge); if (high) board(f, L > 20 ? -L * 0.2 : 0, q.edge === 'steel' ? 0.3 : 0.31, 4.66, lod, q.edge === 'smooth' ? '4.65m' : '4.1m'); stamp(g, f, cx - t.x, 0, cz - t.z, yaw); });
    }
    this.tiles.push(...mine.filter(Boolean));
  }

  /** Plain boxes for shadows, reflections and bounced light. */
  addPrims(prims: PrimList): void {
    for (const [x, z, yaw, hx, hz, y0, y1, mat] of this.blocks) for (let k = 0; k < 4; k++) { const a = yaw + k * 1.5707963, nx = Math.sin(a), nz = Math.cos(a), tx = nz, tz = -nx, n = k % 2 ? hx : hz, t = k % 2 ? hz : hx; prims.push(x + nx * n - tx * t, y0, z + nz * n - tz * t, tx * t * 2, 0, tz * t * 2, 0, y1 - y0, 0, primFlags(true, PrimKind.Mesh, mat), 0); }
  }
  addLights(lights: LightList): void { lights.data.push(...this.lamps.data); lights.count += this.lamps.count; }
  /** Fixed lamps are off by day, these are not: then the ones near the camera join the moving lights (12 floats each) after the first `count`. Returns how many there are now. */
  burn(into: Float32Array, count: number, x: number, z: number, night: number): number {
    const day = 1 - night, D = this.lamps.data; if (day < 0.01) return count;
    if (Math.hypot(x - this.from[0], z - this.from[1]) > 1.5) { this.from = [x, z]; const far = (i: number) => (D[i * 12]! - x) ** 2 + (D[i * 12 + 2]! - z) ** 2; this.near = []; for (let i = 0; i < this.lamps.count; i++) if (far(i) < 9000) this.near.push(i); this.near.sort((a, b) => far(a) - far(b)); }
    for (const i of this.near) { if ((count + 1) * 12 > into.length) break; for (let k = 0; k < 12; k++) into[count * 12 + k] = D[i * 12 + k]! * (k > 3 && k < 7 ? day : 1); count++; } return count;
  }
}
