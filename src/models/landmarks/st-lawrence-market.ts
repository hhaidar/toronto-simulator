/**
 * St. Lawrence Market South: the market hall of 1904 built round the City Hall of 1845, whose front still stands in the middle of the Front Street
 * gable. Brick piers with big green windows, corner pavilions with the name, one steel-arched roof with a glazed lantern along the ridge, and at the
 * lake end the terrace on concrete columns. Real ground falls four metres from Front Street to The Esplanade; here it is level, so the terrace starts
 * on the ground at the north end and stands on its columns from the middle of the hall on. Bays at street level belong to the city's shop fronts (grounds.ts).
 * Model axes: x east, z south, origin in the middle of the hall. Heights from the city model and photographs.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { board, flag, flagOnPole, lattice, planter, railRing } from './dress.ts';
import { MARKET as K } from './grounds.ts';
import { PROFILE, Face, arch, band, beam, clean, doors, gableSlopes, inset, lerp, lookFrom, rect, reveal, ringCircle, ringRect, sheet, slab, steps, sweep, window, worldRing } from './kit.ts';
import { letters, lettersWidth, type CutName, type Sheet } from './letters.ts';
import { GL, L, M } from './mats.ts';
import { hall as pane } from './halls.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const m = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.sl.${n}`, { color, rough, ...o });
const BRICK = m('brick', [0.5, 0.375, 0.315], 0.9, { tex: 'brick_red' }), DARK = m('brick.dark', [0.38, 0.275, 0.23], 0.92, { tex: 'brick_red' }), BUFF = m('brick.buff', [0.6, 0.52, 0.4], 0.9, { tex: 'brick_buff' });
const STONE = m('stone', [0.56, 0.52, 0.44], 0.88, { tex: 'limestone' }), JOINT = m('stone.joint', [0.3, 0.27, 0.23], 0.95), CREAM = m('cream', [0.78, 0.74, 0.64], 0.75);
const GREEN = m('green', [0.075, 0.24, 0.19], 0.5, { coat: 0.2 }), SASH = m('sash', [0.15, 0.32, 0.26], 0.55), SKIRT = m('green.roof', [0.1, 0.34, 0.27], 0.55), PALE = m('green.pale', [0.5, 0.62, 0.49], 0.6);
const ROOF = m('roof', [0.36, 0.31, 0.31], 0.6, { metal: 0.1, tex: 'metal_corrugated' }), BROWN = m('gable', [0.3, 0.245, 0.215], 0.65, { tex: 'metal_corrugated' }), RUST = m('vent', [0.27, 0.185, 0.165], 0.6);
const RED = m('red', [0.36, 0.065, 0.06], 0.5, { coat: 0.2 }), BOARD = m('board', [0.055, 0.052, 0.05], 0.5), GOLD = m('gold', [0.82, 0.7, 0.42], 0.5, { emissive: [1, 0.82, 0.5], emit: 0.9, channel: Emit.Night }), YELLOW = m('yellow', [0.93, 0.8, 0.25], 0.5, { emissive: [1, 0.85, 0.3], emit: 0.5, channel: Emit.Night });
const FRIEZE = m('frieze', [0.86, 0.85, 0.8], 0.55, { emissive: [1, 0.93, 0.8], emit: 0.75, channel: Emit.Night, noSnow: true }), BLACK = m('letter', [0.05, 0.05, 0.055], 0.5), FIELD = m('pediment', [0.66, 0.68, 0.61], 0.7), RELIEF = m('relief', [0.36, 0.44, 0.37], 0.65);
const GLASS = m('glass', [0.105, 0.135, 0.13], 0.07, { glass: true, noSnow: true, emissive: [1, 0.77, 0.47], emit: 0.75, channel: Emit.Interior }), SKYLIGHT = m('glass.roof', [0.1, 0.13, 0.15], 0.12, { glass: true, noSnow: true, emissive: [1, 0.84, 0.6], emit: 0.45, channel: Emit.Interior });
const VOID = m('void', [0.03, 0.03, 0.03], 0.95, { noSnow: true }), LAMP = m('lamp', [0.5, 0.5, 0.47], 0.4, { emissive: [1, 0.83, 0.58], emit: 7, channel: Emit.Night, noSnow: true }), DECK = m('deck', [0.55, 0.53, 0.49], 0.9, { tex: 'concrete' }), POST = m('concrete', [0.52, 0.5, 0.45], 0.9, { tex: 'concrete_wall' }), SAFETY = m('safety', [0.93, 0.66, 0.05], 0.6);
const BLUE = m('bridge', [0.1, 0.27, 0.55], 0.45, { coat: 0.3 }), REDWAY = m('bridge.deck', [0.34, 0.11, 0.09], 0.85);

const { hx: HX, zs: ZS, up: UP } = K, PX = 21.75, SZ = 52.65, EAVE = 9.2, pierZ = (i: number) => K.z0 + K.bay * i;
/** The one big roof: a circle through eaves and lantern. */
const roofY = (x: number) => Math.sqrt(28.51 ** 2 - x * x) - 9.13, LAN = 7.15, ROOF_N = -51.9, ROOF_S = 52.2, LAN_S = 47.7, GABLE = 51.15;
/** Terrace: height of the walkway, its outline, where it begins, the line of columns inside the edge. */
const TOP = 4.2, DW = -25.7, DE = 24, DS = 56, DN = 3.02, DR = 4, INN = 0.42;
const edge = (o: number, n = 5): number[] => { const p: number[] = [DW + o, DN], a = (cx: number, t0: number) => { for (let i = 0; i <= n; i++) { const t = t0 + (i / n) * (Math.PI / 2); p.push(cx - Math.cos(t) * (DR - o), DS - DR + Math.sin(t) * (DR - o)); } }; a(DW + DR, 0); a(DE - DR, Math.PI / 2); p.push(DE - o, DN); return p; };
/** Columns: along both flanks at the piers, along the lake side at the piers of the end wall, two in each rounded corner. */
const COLUMNS: { x: number; z: number; to?: V2; yellow?: boolean }[] = [];
for (let i = 8; i < 16; i++) COLUMNS.push({ x: DW + INN, z: pierZ(i) + (i === 8 ? 0.35 : 0), to: [-PX, pierZ(i) + (i === 8 ? 0.35 : 0)] }, { x: DE - INN, z: pierZ(i) + (i === 8 ? 0.35 : 0), to: [PX, pierZ(i) + (i === 8 ? 0.35 : 0)] });
for (const s of [-1, 1]) { for (const x of K.south) COLUMNS.push({ x: s * x, z: DS - INN, to: [s * x, SZ], yellow: s > 0 && x > 3 }); for (const t of [0.4, 1.17]) COLUMNS.push({ x: (s < 0 ? DW + DR : DE - DR) + s * Math.cos(t) * (DR - INN), z: DS - DR + Math.sin(t) * (DR - INN), to: [s * PX, SZ - 0.9 + (t > 1 ? 0.6 : 0)], yellow: s > 0 }); }
/** Stair from the pavement up through the terrace at the south-west corner. */
const ST = { x0: -22.06, x1: -15.1, z0: 53, z1: 54.6, hole: -20.2, n: 24 };
/** Footbridge over Lower Jarvis Street. */
const BR = { x0: 24, x1: 48.02, z0: 10.7, z1: 13.7, y: 5.05, th: 0.32 };

/** Wall of a flank (s = −1 west, 1 east) at |x| from z0 north to z1 south, and the place of a z on it. */
const flankFace = (s: number, x: number, z0: number, z1: number) => (s < 0 ? Face.from(-x, z0, -x, z1) : Face.from(x, z1, x, z0)), along = (s: number, z: number, z0: number, z1: number) => (s < 0 ? z - z0 : z1 - z);
const WORDS = ['LAWRENCE', 'MARKET'] as const, SUP = 0.52;
/** `track`: air between the letters; `gap` after the T; `word`: between the other two; `sup`: height and typeface of the raised T. */
interface Name { depth?: number; d: number; dots?: number; track?: number; gap?: number; word?: number; sup?: readonly [number, CutName] }
const nameParts = (cut: CutName, h: number, { track = 0.02, gap = 0.42, word = 0.36, sup = [SUP, cut] }: Omit<Name, 'd'>, sx = 1) => ({ a: lettersWidth(cut, 'S', h, 0, sx), b: lettersWidth(sup[1], 'T', h * sup[0], 0, sx), c: WORDS.map((w) => lettersWidth(cut, w, h, track, sx)) as [number, number], word: word * h * sx, near: Math.max(0.02, track) * h, gap: gap * h * sx });
/** The name with its small raised T, `wide` metres long and centred on uc; dots at both ends of some. */
function name(g: Geo, f: Sheet, cut: CutName, uc: number, v: number, h: number, wide: number, o: Name): void {
  const { depth = 0, d, dots, track = 0.02, sup = [SUP, cut] } = o, all = (sx: number) => { const p = nameParts(cut, h, o, sx); return p.a + p.b + p.c[0] + p.word + p.c[1] + p.near + p.gap; }, one = all(1), sx = 1 + (wide - one) / (all(2) - one), p = nameParts(cut, h, o, sx), t = sup[0]; let u = uc - wide / 2;
  letters(g, f, cut, 'S', u, v, h, { depth, d, sx }); u += p.a + p.near; letters(g, f, sup[1], 'T', u, v + h * (1 - t), h * t, { depth, d, sx }); u += p.b + p.gap; WORDS.forEach((w, i) => { letters(g, f, cut, w, u, v, h, { depth, d, sx, track }); u += p.c[i]! + p.word; });
  if (dots) for (const s of [-1, 1]) { const c = uc + s * (wide / 2 + dots), r = h * 0.13, n = 8; for (let i = 1; i + 1 < n; i++) { const P = (k: number): V3 => f.p(c + Math.cos((k / n) * 2 * Math.PI) * r, v + h * 0.45 + Math.sin((k / n) * 2 * Math.PI) * r, d + depth); g.face3(P(0), P(i), P(i + 1)); } }
}
/** Rowlock arch over an opening: brick band between the head of the window and t further out. */
function rowlock(g: Geo, f: Face, uc: number, w: number, vs: number, rise: number, t: number, d: number, mat: number, n = 5): void {
  const hw = w / 2, R = (hw * hw + rise * rise) / (2 * rise), cy = vs + rise - R, a = Math.asin(Math.min(1, hw / R)), P = (r: number, i: number, dd = d): V3 => { const q = -a + (2 * a * i) / n; return f.p(uc + Math.sin(q) * r, cy + Math.cos(q) * r, dd); }; g.use(mat);
  for (let i = 0; i < n; i++) g.quad(P(R, i), P(R, i + 1), P(R + t, i + 1), P(R + t, i));
}
/** Big green market window: three lights under one arched head, a heavy transom, small panes. Returns the outline to cut from the wall. */
const winLoop = (uc: number, w: number, v0: number, vs: number, rise: number, hi: boolean) => arch(uc - w / 2, v0, uc + w / 2, vs, rise, hi ? (rise > 1 ? 12 : 7) : 3);
function marketWindow(g: Geo, f: Face, uc: number, w: number, v0: number, vs: number, rise: number, hi: boolean, back = DARK): void {
  const loop = winLoop(uc, w, v0, vs, rise, hi), D = 0.3; if (!hi) { g.use(GLASS); sheet(g, f, loop, [], 0.05); return; }
  g.use(back); reveal(g, f, loop, 0, -D); g.use(GLASS); sheet(g, f, loop, [], -D); const q = f.sub(0, f.len, 0, -D), hw = w / 2, R = (hw * hw + rise * rise) / (2 * rise), top = (u: number) => vs + rise - R + Math.sqrt(Math.max(0, R * R - (u - uc) ** 2)), inn = inset(loop, 0.12);
  g.use(SASH); band(g, q, loop, inn, 0.08); reveal(g, q, inn, 0.08, 0); const tr = lerp(v0, vs, 0.68); slab(g, q, uc - hw + 0.1, tr - 0.07, uc + hw - 0.1, tr + 0.07, 0, 0.1, 'lr');
  for (const s of [-1, 1]) slab(g, q, uc + (s * w) / 6 - 0.06, v0 + 0.1, uc + (s * w) / 6 + 0.06, top(uc + (s * w) / 6) - 0.05, 0, 0.09, 'tb');
  const bar = (u0: number, v: number, u1: number, v1: number) => g.quad(q.p(u0, v, 0.03), q.p(u1, v, 0.03), q.p(u1, v1, 0.03), q.p(u0, v1, 0.03));
  for (let i = 1; i < 9; i++) if (i % 3) { const u = uc - hw + (w * i) / 9; bar(u - 0.018, v0 + 0.1, u + 0.018, top(u) - 0.08); } for (const k of [0.23, 0.45]) { const v = lerp(v0, vs, k); bar(uc - hw + 0.1, v - 0.018, uc + hw - 0.1, v + 0.018); } if (vs + rise - tr > 1.5) { const v = tr + 0.85, r = Math.sqrt(Math.max(0, R * R - (v - (vs + rise - R)) ** 2)), e = Math.min(hw, r) - 0.08; bar(uc - e, v - 0.018, uc + e, v + 0.018); }
}

// ---- roof -------------------------------------------------------------------------------------------------------------------------------------------
function roof(g: Geo, hi: boolean): void {
  const xs = hi ? [21.16, 19.5, 17.7, 15.78, 13.75, 11.63, 9.42, LAN] : [21.16, 17.7, 12.7, LAN], N = (x: number): V3 => { const l = 28.51; return [x / l, (roofY(x) + 9.13) / l, 0]; };
  /** Strip of the vault between two z, smooth across; ribs of the sheets run down the slope. */
  const vault = (pts: V2[], z0: number, z1: number, off = 0, under = false) => { let v = 0; pts.forEach(([x, y], i) => { const p = pts[i - 1]; if (p) v += Math.hypot(x - p[0], y - p[1]); const n = Math.abs(x) > 21.2 ? N(Math.sign(x) * 21.16) : N(x), q: V3 = under ? [-n[0], -n[1], 0] : n, a = g.v([x, y + off, z0], q, z0, v); g.v([x, y + off, z1], q, z1, v); if (i) { if (under) g.tri(a - 2, a - 1, a + 1).tri(a - 2, a + 1, a); else g.tri(a - 2, a + 1, a - 1).tri(a - 2, a, a + 1); } }); };
  const half = (s: number, eave = true): V2[] => { const p: V2[] = [...(eave ? [[22.2, 9.9] as V2] : []), ...xs.map((x): V2 => [x, roofY(x)])].map(([x, y]) => [s * x!, y!]); return s > 0 ? p : p.reverse(); };
  g.use(ROOF); for (const s of [-1, 1]) { vault(half(s, false), ROOF_N, -44.2); vault(half(s), -44.2, ROOF_S); } const crown: V2[] = (hi ? [LAN, 4.8, 2.4, 0, -2.4, -4.8, -LAN] : [LAN, 0, -LAN]).map((x) => [x, roofY(x)]); vault(crown, LAN_S - 0.1, ROOF_S);
  if (!hi) return;
  // edge and underside where the vault stands out over the lake gable
  const all: V2[] = [...half(1), ...crown.slice(1), ...half(-1).slice(1)]; g.use(BROWN); vault(all, GABLE, ROOF_S, -0.2, true); g.use(BROWN); for (let i = 0; i + 1 < all.length; i++) { const [a, b] = [all[i]!, all[i + 1]!]; g.quad([a[0], a[1], ROOF_S], [b[0], b[1], ROOF_S], [b[0], b[1] - 0.2, ROOF_S], [a[0], a[1] - 0.2, ROOF_S]); }
  // snow guards: two lines of pipe on brackets above each eave
  for (const s of [-1, 1]) for (const x of [20.35, 18.6]) { const y = roofY(x), n = N(s * x), P = (z: number, h: number): V3 => [s * x + n[0] * h, y + n[1] * h, z]; g.use(RUST); for (const h of [0.16, 0.3]) beam(g, P(-43.5, h), P(51, h), 0.045, 0.045, [0, 1, 0], false); for (let i = 0; i <= 16; i++) { const z = -43.3 + i * 5.89; g.quad2(P(z - 0.05, -0.02), P(z + 0.05, -0.02), P(z + 0.05, 0.34), P(z - 0.05, 0.34)); } }
  // ventilators on the west slope, hoods on the lantern
  g.use(RUST); for (const z of [-39.3, -33.3, -27, -20.7, -14.7, -8.7, -2.7]) { const x = -18.75, y = roofY(x) - 0.25; g.lathe(x, z, [[0.62, y], [0.36, y + 0.95], [0.34, y + 1.5], [0.47, y + 1.62], [0.47, y + 2.3], [0.4, y + 2.42], [0, y + 2.46]], 9); }
  for (const [x, z] of [[4.9, -23.6], [4.9, -11.2], [4.9, -5], [4.9, 1.3], [-3.6, 13.3], [-3.6, 19.5], [-3.6, 25.7], [-3.6, 37.8]] as const) { const y = lantern(x) + 0.12; g.cylinder([x, y, z - 1.4], [x, y, z + 1.4], 0.72, 0.72, 9, true); }
}
/** Roof of the lantern. */
const lantern = (x: number) => 22.28 - (Math.abs(x) / 7.55) * 1.42;
function lanternWalls(g: Geo, hi: boolean): void {
  const z0 = -51.7, lou = -37, n = 14, bay = (LAN_S - lou) / n;
  for (const s of [-1, 1]) {
    const f = flankFace(s, LAN, z0, LAN_S), U = (z: number) => along(s, z, z0, LAN_S), span = (a: number, b: number): [number, number] => { const p = U(a), q = U(b); return p < q ? [p, q] : [q, p]; }, y0 = roofY(LAN) - 0.15, y1 = 20.86;
    g.use(PALE); const [a, b] = span(z0, LAN_S), [l0, l1] = span(z0, lou), [w0, w1] = span(lou, LAN_S); slab(g, f, a, y0, b, y0 + 0.55, 0, 0.1, 'lrb'); slab(g, f, a, y1 - 0.16, b, y1, 0, 0.1, 'lrt');
    g.use(SKYLIGHT); g.quad(f.p(w0, y0 + 0.5, 0), f.p(w1, y0 + 0.5, 0), f.p(w1, y1 - 0.1, 0), f.p(w0, y1 - 0.1, 0)); g.use(VOID); g.quad(f.p(l0, y0 + 0.5, 0), f.p(l1, y0 + 0.5, 0), f.p(l1, y1 - 0.1, 0), f.p(l0, y1 - 0.1, 0));
    g.use(PALE); for (let i = 0; i <= n; i++) { const u = U(lou + i * bay); slab(g, f, u - 0.09, y0 + 0.5, u + 0.09, y1 - 0.1, 0, 0.12, 'tb'); } for (const z of [z0 + 0.1, -46.6, -41.8]) { const u = U(z); slab(g, f, u - 0.08, y0 + 0.5, u + 0.08, y1 - 0.1, 0, 0.14, 'tb'); }
    const vm = lerp(y0 + 0.55, y1 - 0.16, 0.5); if (hi) { slab(g, f, w0, vm - 0.03, w1, vm + 0.03, 0, 0.05, 'lr'); for (let i = 0; i < n; i++) for (let k = 1; k < 5; k++) { const u = U(lou + (i + k / 5) * bay); g.quad(f.p(u - 0.025, y0 + 0.5, 0.04), f.p(u + 0.025, y0 + 0.5, 0.04), f.p(u + 0.025, y1 - 0.1, 0.04), f.p(u - 0.025, y1 - 0.1, 0.04)); } }
    g.use(CREAM); for (let i = 0; i < (hi ? 6 : 3); i++) { const k = hi ? 6 : 3, v = lerp(y0 + 0.6, y1 - 0.2, (i + 0.12) / k), h = (y1 - y0 - 0.8) / k; g.quad(f.p(l0, v, 0.13), f.p(l1, v, 0.13), f.p(l1, v + h * 0.7, 0.02), f.p(l0, v + h * 0.7, 0.02)); }
    // roof of the lantern with its green edge
    const E = (x: number, z: number): V3 => [s * x, lantern(x), z]; g.use(ROOF); if (s > 0) g.quad(E(7.55, LAN_S + 0.35), E(7.55, z0), E(0, z0), E(0, LAN_S + 0.35), [[LAN_S, 0], [z0, 0], [z0, 7.7], [LAN_S, 7.7]]); else g.quad(E(7.55, z0), E(7.55, LAN_S + 0.35), E(0, LAN_S + 0.35), E(0, z0), [[z0, 0], [LAN_S, 0], [LAN_S, 7.7], [z0, 7.7]]);
    g.use(GREEN); beam(g, [s * 7.5, lantern(7.5) - 0.1, z0], [s * 7.5, lantern(7.5) - 0.1, LAN_S + 0.36], 0.12, 0.2);
  }
  const f = Face.from(-LAN, LAN_S, LAN, LAN_S), e: V2[] = [[0, 18.2], [2 * LAN, 18.2], [2 * LAN, 20.86], [LAN, 22.2], [0, 20.86]]; g.use(BROWN); sheet(g, f, e); g.use(GREEN); for (const s of [-1, 1]) beam(g, [s * 7.6, lantern(7.6) - 0.06, LAN_S + 0.3], [0, 22.24, LAN_S + 0.3], 0.14, 0.18, [0, 1, 0], false);
}

// ---- Front Street ----------------------------------------------------------------------------------------------------------------------------------
const FZ = -52.5, CZ = -52.97, coping = (x: number) => roofY(x) + 0.42;
/** u on the north wall of a place |x| on side s. */
const north = (z: number) => Face.from(25, z, -25, z), NU = (s: number, x: number) => 25 - s * x;
const turn = (p: V2[]): V2[] => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]!; a += q[0] * r[1] - r[0] * q[1]; }); return a < 0 ? [...p].reverse() : p; };
/** Rusticated ground storey: courses of stone with open joints, cut to the arches; between the openings only what is left of each course. */
function rustic(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, n: number, arches: { uc: number; r: number; vs: number }[], hi: boolean): void {
  const holes = arches.map((a) => arch(a.uc - a.r, v0, a.uc + a.r, a.vs, a.r, hi ? 10 : 4)); g.use(hi ? JOINT : STONE); sheet(g, f, rect(u0, v0, u1, v1), holes, hi ? -0.035 : 0); if (!hi) return;
  g.use(STONE); const T = 0.3, w = (a: { r: number; vs: number }, v: number) => { const r = a.r + T; return v <= a.vs ? r : v >= a.vs + r - 1e-6 ? 0 : Math.sqrt(r * r - (v - a.vs) ** 2); }, h = (v1 - v0) / n;
  for (let i = 0; i < n; i++) {
    const a = v0 + i * h + (i ? 0.03 : 0), b = v0 + (i + 1) * h, cut = new Set([a, b]); for (const q of arches) { const t = q.vs + q.r + T; if (t > a && t < b) for (const k of [0, 0.12, 0.45]) cut.add(Math.max(a, t - k)); }
    const vs = [...cut].sort((x, y) => x - y); for (let c = 0; c + 1 < vs.length; c++) { const [lo, up] = [vs[c]!, vs[c + 1]!], open = arches.filter((q) => w(q, lo) + w(q, up) > 0); let l0 = u0, l1 = u0; for (const q of [...open, null]) { const r0 = q ? q.uc - w(q, lo) : u1, r1 = q ? q.uc - w(q, up) : u1; g.quad(f.p(l0, lo), f.p(r0, lo), f.p(r1, up), f.p(l1, up)); if (q) { l0 = q.uc + w(q, lo); l1 = q.uc + w(q, up); } } }
  }
  for (const a of arches) { const n = a.r > 1.5 ? 13 : 9; for (let i = 0; i < n; i++) { const t0 = Math.PI * (1 - (i + 0.03) / n), t1 = Math.PI * (1 - (i + 0.97) / n), key = i === (n - 1) / 2, o = key ? 0.42 : 0.3, d = key ? 0.12 : 0.04, P = (t: number, r: number, dd = d) => f.p(a.uc + Math.cos(t) * r, a.vs + Math.sin(t) * r, dd); g.quad(P(t0, a.r), P(t1, a.r), P(t1, a.r + o), P(t0, a.r + o)); if (key) { g.quad(P(t0, a.r, 0), P(t0, a.r), P(t0, a.r + o), P(t0, a.r + o, 0)); g.quad(P(t1, a.r), P(t1, a.r, 0), P(t1, a.r + o, 0), P(t1, a.r + o)); g.quad(P(t0, a.r, 0), P(t1, a.r, 0), P(t1, a.r), P(t0, a.r)); } } for (const s of [-1, 1]) for (let v = v0; v < a.vs - 0.05; v += h) { const e = Math.min(a.vs, v + h) - 0.03, x = a.uc + s * a.r; s < 0 ? g.quad(f.p(x - 0.3, v, 0.04), f.p(x, v, 0.04), f.p(x, e, 0.04), f.p(x - 0.3, e, 0.04)) : g.quad(f.p(x, v, 0.04), f.p(x + 0.3, v, 0.04), f.p(x + 0.3, e, 0.04), f.p(x, e, 0.04)); } }
}
function front(g: Geo, hi: boolean): void {
  // the old City Hall: stone arches, two storeys of sash windows between strips of buff brick, the market's gable on top
  const f = north(CZ), c = 25, gable: V2[] = [[c - 7.7, 5.5], [c + 7.7, 5.5], [c + 7.7, 20.6], [c, 22.3], [c - 7.7, 20.6]], win: V2[][] = [];
  for (const x of [-5.55, -1.6, 1.6, 5.55]) win.push(rect(c + x - 0.65, 6.3, c + x + 0.65, 8.5), rect(c + x - 0.65, 10.6, c + x + 0.65, 12.35));
  g.use(BRICK); sheet(g, f, gable, hi ? win : []); for (const w of win) if (hi) { window(g, f, w, { glass: GL.dim, frame: RED, depth: 0.24, t: 0.13, transoms: [0.5], bar: 0.07 }, RED); g.use(STONE); slab(g, f, w[0]![0] - 0.15, w[0]![1] - 0.18, w[1]![0] + 0.15, w[0]![1], 0, 0.12); } else { g.use(GL.dim); sheet(g, f, w, [], 0.04); }
  const A = [{ uc: c - 5.7, r: 1.17, vs: 3.45 }, { uc: c, r: 2.2, vs: 2.62 }, { uc: c + 5.7, r: 1.17, vs: 3.45 }]; rustic(g, f, c - 7.7, c + 7.7, 0.1, 5.3, 8, A, hi); g.use(STONE); slab(g, f, c - 7.85, 5.3, c + 7.85, 5.62, 0, 0.16);
  for (const a of A) { const D = a.r > 2 ? 0.9 : 0.55, loop = arch(a.uc - a.r, 0.1, a.uc + a.r, a.vs, a.r, hi ? 10 : 4), q = f.sub(0, f.len, 0, -D); g.use(STONE); reveal(g, f, loop, 0, -D); g.use(pane('marketArches')); sheet(g, q, loop); if (!hi) continue;
    g.use(RED); const inn = inset(loop, 0.12); band(g, q, loop, inn, 0.08); const h = 2.55, e = a.r - 0.12, b = q.sub(a.uc - e, a.uc + e, 0.1, 0.02); doors(g, b, 0, 2 * e, h, a.r > 2 ? 4 : 2, { frame: RED, glass: pane('marketArches'), pull: L.brass, d: 0.02, rail: 0.13, panel: a.r > 2 ? 0.25 : 0.75 }); g.use(RED); slab(g, q, a.uc - e, h + 0.05, a.uc + e, h + 0.25, 0.02, 0.14, 'lr'); for (let i = 1; i < (a.r > 2 ? 6 : 4); i++) { const t = (Math.PI * i) / (a.r > 2 ? 6 : 4), y = h + 0.25, R = (() => { let k = 0.2; while (k < 4) { const u = Math.cos(t) * k, v = y + Math.sin(t) * k; if (v <= a.vs ? Math.abs(u) > e : Math.hypot(u, v - a.vs) > e) break; k += 0.05; } return k; })(); beam(g, q.p(a.uc + Math.cos(t) * 0.1, y, 0.05), q.p(a.uc + Math.cos(t) * R, y + Math.sin(t) * R, 0.05), 0.05, 0.05, [0, 0, 1], false); } }
  g.use(BUFF); for (const [a, b] of [[-7.7, -6.95], [-3.98, -3.2], [3.2, 3.98], [6.95, 7.7]] as const) { slab(g, f, c + a, 5.62, c + b, 13.7, 0, 0.12, 'tb'); if (hi) { g.use(STONE); for (const v of [9.25, 13.4]) slab(g, f, c + a - 0.07, v, c + b + 0.07, v + 0.32, 0, 0.2); g.use(BUFF); } } slab(g, f, c - 7.7, 13.72, c + 7.7, 14.35, 0, 0.14);
  board(g, f, c - 7.7, 14.88, c + 7.7, 16.42, BOARD, CREAM, 0.12); g.use(GOLD); if (hi) name(g, f, 'slab', c, 15.24, 0.84, 12.6, { d: 0.15, dots: 0.7 });
  for (const s of [-1, 1]) { const r = s > 0 ? Face.from(7.7, -51.5, 7.7, CZ) : Face.from(-7.7, CZ, -7.7, -51.5); g.use(BRICK); g.quad(r.p(0, 0.1), r.p(r.len, 0.1), r.p(r.len, 20.6), r.p(0, 20.6)); g.use(GREEN); beam(g, [s * 7.98, 20.52, -52.28], [0, 22.42, -52.28], 1.75, 0.26); }
  if (hi) { const p: V3 = [0, 5.75, CZ - 0.1], q: V3 = [0, 7.5, CZ - 2.2]; g.use(M.paintWhite); beam(g, p, q, 0.06, 0.06); flag(g, [0, 6.62, CZ - 1.12], [0.8, -0.6], 0.85, 'canada', [0, 0.64, -0.77], 0.5); }
  // brick wings under the curve of the roof
  for (const s of [-1, 1]) {
    const F = north(FZ), U = (x: number) => NU(s, x), T = (x: number) => coping(x) - 0.72, panels = [[10.2, 14.2], [16, 19.7]] as const, loops = panels.map(([a, b]) => { const p: V2[] = [[U(a), 0.1], [U(b), 0.1]], n = hi ? 6 : 1; for (let j = n - 1; j >= 0; j--) { const x1 = lerp(a, b, (j + 1) / n), x0 = lerp(a, b, j / n); p.push([U(x1), T(x1)], [U(x0), hi ? T(x1) : T(x0)]); } return turn(p); });
    const outer: V2[] = [[U(7.7), 0.1], [U(20.4), 0.1]]; const n = hi ? 9 : 3; for (let i = n; i >= 0; i--) { const x = lerp(7.7, 20.4, i / n); outer.push([U(x), coping(x)]); } g.use(BRICK); sheet(g, F, turn(outer), loops);
    panels.forEach(([a, b], k) => { const q = F.sub(0, F.len, 0, -0.26), uc = U((a + b) / 2), w = b - a - 0.36, dw = 2.1, holes = [winLoop(uc, w, 5.25, 8, 0.45, hi), arch(uc - dw / 2, 0.1, uc + dw / 2, 2.8, 0.36, hi ? 5 : 2)]; g.use(DARK); if (hi) reveal(g, F, loops[k]!, 0, -0.26); g.use(BRICK); sheet(g, q, loops[k]!, hi ? holes : []); marketWindow(g, q, uc, w, 5.25, 8, 0.45, hi);
      if (!hi) { g.use(GL.lobby); sheet(g, q, holes[1]!, [], 0.04); return; }
      rowlock(g, q, uc, w, 8, 0.45, 0.36, 0.05, DARK); rowlock(g, q, uc, dw, 2.8, 0.36, 0.34, 0.05, DARK, 5); g.use(DARK); slab(g, q, uc - w / 2 - 0.1, 5.08, uc + w / 2 + 0.1, 5.25, 0, 0.12);
      g.use(DARK); reveal(g, q, holes[1]!, 0, -0.45); const e = q.sub(uc - dw / 2, uc + dw / 2, 0.1, -0.45); g.use(GL.lobby); sheet(g, e, arch(0, 0, dw, 2.7, 0.36, 5)); doors(g, e, 0.04, dw - 0.04, 2.35, 2, { frame: k && s < 0 ? BOARD : GREEN, glass: GL.lobby, pull: L.brass, d: 0.02, rail: 0.11, panel: 0.3, lite: true }); g.use(k && s < 0 ? BOARD : GREEN); slab(g, e, 0, 2.35, dw, 2.8, 0.02, 0.12, 'lrt');
      if (s < 0) { g.use(FRIEZE); letters(g, e, 'black', k ? "PADDINGTON'S PUMP" : 'ST LAWRENCE MARKET', dw / 2, 2.5, 0.125, { center: true, d: 0.125 }); } });
    g.use(GREEN); const m = hi ? 9 : 3; for (let i = 0; i < m; i++) { const a = lerp(7.72, 20.5, i / m), b = lerp(7.72, 20.5, (i + 1) / m); beam(g, [s * a, coping(a) + 0.08, -52.22], [s * b, coping(b) + 0.08, -52.22], 0.95, 0.26, [0, 1, 0], false); }
  }
}

// ---- pavilions with the name on Market Street and Lower Jarvis Street ------------------------------------------------------------------------------------
function pavilion(g: Geo, s: number, hi: boolean): void {
  const zN = -52.72, zS = -44.4, f = flankFace(s, 21.3, zN, zS), U = (z: number) => along(s, z, zN, zS), uc = U(-48.4), out = PX - 21.3;
  g.use(BRICK); g.box((s * (19.7 + PX)) / 2, 4.55, (zN - 50.55) / 2, PX - 19.7, 8.9, -50.55 - zN, 'yY'); g.box((s * (20.4 + PX)) / 2, 4.55, (-46.25 + zS) / 2, PX - 20.4, 8.9, zS + 46.25, 'yY');
  const [a, b] = [U(-50.55), U(-46.25)].sort((i, j) => i - j) as [number, number], win = winLoop(uc, 3.9, 5.35, 6.45, 1.95, hi), door = arch(uc - 0.85, 0.1, uc + 0.85, 2.95, 0.4, hi ? 5 : 2); sheet(g, f, rect(a, 0.1, b, 9), hi ? [win, door] : []);
  g.use(DARK); g.quad(f.p(a, 8.98, 0), f.p(b, 8.98, 0), f.p(b, 8.98, out), f.p(a, 8.98, out)); // under the frieze
  if (hi) {
    marketWindow(g, f, uc, 3.9, 5.35, 6.45, 1.95, true); rowlock(g, f, uc, 3.9, 6.45, 1.95, 0.5, 0.06, DARK, 12); g.use(DARK); slab(g, f, a, 5.12, b, 5.35, 0, 0.12, 'lr'); g.use(DARK); slab(g, f, uc - 0.16, 8.32, uc + 0.16, 8.95, 0, 0.14);
    reveal(g, f, door, 0, -0.4); rowlock(g, f, uc, 1.7, 2.95, 0.4, 0.34, 0.05, DARK, 5); const e = f.sub(uc - 0.85, uc + 0.85, 0.1, -0.4), pub = s < 0; g.use(GL.lobby); sheet(g, e, arch(0, 0, 1.7, 2.85, 0.4, 5)); doors(g, e, 0.04, 1.66, 2.4, 2, { frame: pub ? BOARD : GREEN, glass: GL.lobby, pull: L.brass, d: 0.02, rail: 0.1, panel: 0.35, lite: true }); g.use(pub ? BOARD : GREEN); slab(g, e, 0, 2.4, 1.7, 2.92, 0.02, 0.12, 'lrt');
    if (pub) { g.use(FRIEZE); letters(g, e, 'black', "PADDINGTON'S", 0.85, 2.64, 0.12, { center: true, d: 0.125 }); letters(g, e, 'black', 'PUMP', 0.85, 2.46, 0.11, { center: true, d: 0.125 }); }
    g.use(LAMP); g.box(s * 21.55, 8.86, -48.4, 0.16, 0.09, 0.8);
  } else { g.use(GLASS); sheet(g, f, win, [], 0.05); g.use(GL.lobby); sheet(g, f, door, [], 0.05); }
  // frieze with the name, cornice, pediment, its little roof running back into the big one
  const path = s < 0 ? [-19.2, zN - 0.04, -PX - 0.04, zN - 0.04, -PX - 0.04, zS + 0.04, -19.6, zS + 0.04] : [19.6, zS + 0.04, PX + 0.04, zS + 0.04, PX + 0.04, zN - 0.04, 19.2, zN - 0.04]; g.use(GREEN); sweep(g, path, false, [[0, 0], [0.07, 0], [0.07, 0.2], [0, 0.2]], 8.96); g.use(FRIEZE); sweep(g, path, false, [[0, 0], [0, 1.32]], 9.16, false); g.use(GREEN); sweep(g, path, false, hi ? PROFILE.cornice(0.62, 1.02) : [[0, 0], [0.6, 0.45], [0.6, 1.02], [0, 1.05]], 10.46);
  const [xa, xb] = s < 0 ? [-PX - 0.6, -19.2] : [19.2, PX + 0.6]; g.quad([xa, 11.47, zS + 0.1], [xb, 11.47, zS + 0.1], [xb, 11.47, zN - 0.1], [xa, 11.47, zN - 0.1]);
  const F = flankFace(s, PX, zN, zS), h = 3.3, pc = U(-48.4), v0 = 11.5, rise = 2.75; g.use(FIELD); sheet(g, F, [[pc - h, v0], [pc + h, v0], [pc, v0 + rise]], [], 0.04);
  g.use(GREEN); for (const e of [-1, 1]) beam(g, F.p(pc + e * (h + 0.22), v0 + 0.04, 0.3), F.p(pc, v0 + rise + 0.2, 0.3), 0.7, 0.3, [0, 1, 0], false); g.use(ROOF); gableSlopes(g, F, pc - h, pc + h, v0 + 0.12, rise + 0.26, 0.62, -6.3, 0.2);
  if (!hi) return; g.use(BLACK); name(g, F, 'black', U(-48.52), 9.39, 0.86, 7.6, { depth: 0.06, d: 0.045, track: 0.13, gap: 0.62, word: 0.62, sup: [0.62, 'slab'] }); scrolls(g, F, pc, v0 + 0.08);
}
/** Relief of the pediment: a fan over two linked rings in the middle, a double band that rolls away to both sides, spirals under it. */
function scrolls(g: Geo, f: Face, uc: number, v0: number): void {
  g.use(RELIEF); const ribbon = (p: V2[], t: number) => { for (let i = 0; i + 1 < p.length; i++) { const a = p[i]!, b = p[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * t, ny = ((b[0] - a[0]) / l) * t; g.quad(f.p(uc + a[0] - nx, v0 + a[1] - ny, 0.08), f.p(uc + b[0] - nx, v0 + b[1] - ny, 0.08), f.p(uc + b[0] + nx, v0 + b[1] + ny, 0.08), f.p(uc + a[0] + nx, v0 + a[1] + ny, 0.08)); } };
  const bow = (cu: number, cv: number, ru: number, rv: number, a0: number, a1: number, n: number, shrink = 0): V2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + (a1 - a0) * t, q = 1 - shrink * t; return [cu + Math.cos(a) * ru * q, cv + Math.sin(a) * rv * q]; });
  ribbon([[-0.6, 1.34], ...bow(0, 1.36, 0.52, 0.5, Math.PI, 0, 10), [0.6, 1.34]], 0.035); ribbon([[-0.6, 1.34], [-0.2, 1.4], [0.2, 1.4], [0.6, 1.34]], 0.03); ribbon(bow(0, 1.5, 0.27, 0.22, Math.PI, 0, 7), 0.028); ribbon([[-0.27, 1.5], [0.27, 1.5]], 0.025);
  for (const s of [-1, 1]) {
    ribbon(bow(s * 0.09, 1.08, 0.17, 0.27, 0, 2 * Math.PI, 11), 0.026); const side = (p: V2[]): V2[] => p.map(([u, v]) => [s * u, v]);
    ribbon(side([[0, 0.72], [0.4, 0.7], [0.62, 0.84], [0.74, 1.08], [0.95, 1.16], [1.3, 1.12], [1.65, 0.92], [1.95, 0.6], [2.25, 0.14]]), 0.034); ribbon(side([[0, 0.55], [0.5, 0.52], [0.76, 0.68], [0.9, 0.92], [1.2, 0.94], [1.52, 0.74], [1.75, 0.42], [1.86, 0.1]]), 0.03); ribbon(side([[2.05, 0.62], [2.35, 0.5], [2.6, 0.22]]), 0.03);
    ribbon(side(bow(1.28, 0.42, 0.3, 0.3, -0.5 * Math.PI, 2.1 * Math.PI, 14, 0.75)), 0.03); ribbon(side(bow(0.5, 0.2, 0.26, 0.24, 0, Math.PI, 8)), 0.028); ribbon(side(bow(0.5, 0.2, 0.12, 0.11, 0, Math.PI, 5)), 0.024);
  }
}

// ---- flanks and lake end ---------------------------------------------------------------------------------------------------------------------------
function flank(g: Geo, s: number, hi: boolean): void {
  const zN = -44.4, zS = ZS, f = flankFace(s, HX, zN, zS), U = (z: number) => along(s, z, zN, zS); g.use(BRICK); if (!hi) g.quad(f.p(0, UP), f.p(f.len, UP), f.p(f.len, EAVE), f.p(0, EAVE));
  for (let i = 0; i < 16; i++) { const z0 = i ? pierZ(i) : zN, z1 = i < 15 ? pierZ(i + 1) : zS, uc = U((Math.max(pierZ(i), -45.3) + pierZ(i + 1)) / 2), w = 4; if (hi) { const [a, b] = [U(z0), U(z1)].sort((p, q) => p - q) as [number, number]; g.use(BRICK); sheet(g, f, rect(a, UP, b, EAVE), [winLoop(uc, w, 5.35, 8.3, 0.5, true)]); rowlock(g, f, uc, w, 8.3, 0.5, 0.36, 0.05, DARK); g.use(DARK); slab(g, f, uc - w / 2 - 0.12, 5.18, uc + w / 2 + 0.12, 5.35, 0, 0.12); g.use(LAMP); const p = f.p(uc, 9.08, 0.42); g.box(p[0], p[1], p[2], 0.16, 0.09, 0.5, 'Y'); } marketWindow(g, f, uc, w, 5.35, 8.3, 0.5, hi); }
  for (let i = 1; i < 16; i++) { const u = U(pierZ(i)); g.use(BRICK); slab(g, f, u - K.half, 0.1, u + K.half, 8.6, 0, PX - HX, 'tb'); g.use(CREAM); slab(g, f, u - 0.74, 8.6, u + 0.74, EAVE, 0, 0.84, hi ? 't' : 'tb'); if (!hi) continue; if (i % 2) { g.use(GREEN); slab(g, f, u + 0.74, i < 8 ? 0.2 : TOP, u + 0.86, 9.3, 0.02, 0.14, 'tb'); } }
}
/** Green gutter on the piers all round, from pavilion to pavilion. */
function gutter(g: Geo, hi: boolean): void { g.use(GREEN); sweep(g, [-HX, -44.3, -HX, ZS, HX, ZS, HX, -44.3], false, hi ? [[0, 0], [0.88, 0], [0.88, 0.3], [1.02, 0.36], [1.24, 0.42], [1.26, 0.74], [1.02, 0.74]] : [[0, 0], [0.95, 0], [1.25, 0.74], [1.02, 0.74]], EAVE); }
function lakeEnd(g: Geo, hi: boolean): void {
  const f = Face.from(-HX, ZS, HX, ZS), c = HX, wins = [[-17.75, 3.9], [-11.72, 4], [-6.0, 2.5], [6.0, 2.5], [11.72, 4], [17.75, 3.9]] as const, arc = arch(c - 2.6, TOP, c + 2.6, 5.75, 2.6, hi ? 14 : 5);
  g.use(BRICK); sheet(g, f, rect(0, UP, 2 * HX, EAVE), hi ? [...wins.map(([x, w]) => winLoop(c + x, w, 5.35, 8.3, w > 3 ? 0.5 : 0.32, true)), arc] : [arc]);
  for (const [x, w] of wins) { const r = w > 3 ? 0.5 : 0.32; marketWindow(g, f, c + x, w, 5.35, 8.3, r, hi); if (hi) { rowlock(g, f, c + x, w, 8.3, r, 0.36, 0.05, DARK, w > 3 ? 7 : 5); g.use(DARK); slab(g, f, c + x - w / 2 - 0.1, 5.18, c + x + w / 2 + 0.1, 5.35, 0, 0.12); } }
  // door under a wide blind arch on to the terrace
  const q = f.sub(0, f.len, 0, -0.32), d = arch(c - 1, TOP, c + 1, 6.3, 1, hi ? 8 : 4); g.use(DARK); reveal(g, f, arc, 0, -0.32); g.use(BRICK); sheet(g, q, arc, [d]); g.use(DARK); reveal(g, q, d, 0, -0.3); g.use(GL.lobby); sheet(g, q, d, [], -0.3); if (hi) { rowlock(g, f, c, 5.2, 5.75, 2.599, 0.55, 0.06, DARK, 14); const e = q.sub(c - 1, c + 1, TOP, -0.3); doors(g, e, 0, 2, 2.2, 2, { frame: GREEN, glass: GL.lobby, pull: L.brass, d: 0.02, rail: 0.11, panel: 0.2, lite: true }); g.use(GREEN); slab(g, e, 0, 2.2, 2, 2.36, 0.02, 0.1, 'lr'); }
  for (const s of [-1, 1]) { // piers; the corner ones wrap round
    g.use(BRICK); for (const x of K.south.slice(1)) slab(g, f, c + s * x - 0.75, 0.1, c + s * x + 0.75, EAVE, 0, SZ - ZS, 'tb'); slab(g, f, c + s * 2.75 - 0.26, 0.1, c + s * 2.75 + 0.26, TOP - 0.35, 0, 0.3, 'tb'); const x0 = 19.9; g.box((s * (x0 + PX)) / 2, 4.35, (50.24 + SZ) / 2, PX - x0, 8.5, SZ - 50.24, 'yY'); g.use(CREAM); g.box((s * (x0 + PX)) / 2, 8.9, (50.24 + SZ) / 2, PX - x0 + 0.16, 0.6, SZ - 50.24 + 0.16, 'Y');
  }
  if (hi) for (const [a, b] of [[9.45, 14], [15.7, 19.8]] as const) { g.use(GREEN); slab(g, f, c + a, 0.12, c + b, 3.45, 0, 0.34, 'b'); g.use(SKIRT); g.quad(f.p(c + a + 0.35, 0.16, 0.36), f.p(c + b - 0.35, 0.16, 0.36), f.p(c + b - 0.35, 3.1, 0.36), f.p(c + a + 0.35, 3.1, 0.36)); g.use(GREEN); for (let i = 1; i < 7; i++) { const v = 0.16 + i * 0.42; slab(g, f, c + a + 0.35, v - 0.02, c + b - 0.35, v + 0.02, 0.36, 0.385, 'lr'); } }
  // green lean-to over the wall, corrugated gable set back behind it, louvre and name
  g.use(SKIRT); const e = ZS + 1.2, yb = 11.35, P = (x: number, z: number, y: number): V3 => [x, y, z]; g.quad(P(-22.2, e, 9.9), P(22.2, e, 9.9), P(20.1, GABLE, yb), P(-20.1, GABLE, yb)); if (hi) { g.use(GREEN); for (let i = 0; i <= 28; i++) { const x = -21.4 + i * 1.5286, k = 20.1 / 22.2; beam(g, P(x, e - 0.02, 9.94), P(x * k, GABLE, yb + 0.03), 0.06, 0.05, [0, 1, 0], false); } }
  const b = Face.from(-25, GABLE, 25, GABLE), top: V2[] = [], n = hi ? 18 : 6; for (let i = 0; i <= n; i++) { const x = lerp(20.9, -20.9, i / n); top.push([25 + x, roofY(x) - 0.12]); } g.use(BROWN); sheet(g, b, [[25 - 20.9, 9.8], [25 + 20.9, 9.8], ...top]);
  g.use(SKIRT); slab(g, b, 25 - 6.55, 12.55, 25 + 6.85, 14.12, 0, 0.08); g.use(YELLOW); if (hi) name(g, b, 'slab', 25.15, 12.88, 0.92, 11.6, { d: 0.1, dots: 0.42 }); g.use(VOID); slab(g, b, 25 - 14.35, 11.6, 25 - 13.45, 14.1, 0, 0.06); if (hi) { g.use(BROWN); for (let i = 0; i < 9; i++) slab(g, b, 25 - 14.35, 11.68 + i * 0.27, 25 - 13.45, 11.76 + i * 0.27, 0.06, 0.12, 'lr'); }
}

// ---- terrace ---------------------------------------------------------------------------------------------------------------------------------------
function terrace(g: Geo, hi: boolean): void {
  const out = edge(0, hi ? 5 : 2), ring = [...out, HX + 0.02, DN, HX + 0.02, ZS + 0.02, -HX - 0.02, ZS + 0.02, -HX - 0.02, DN], hole = [ST.hole, ST.z0 - 0.05, ST.x1, ST.z0 - 0.05, ST.x1, ST.z1 + 0.05, ST.hole, ST.z1 + 0.05]; g.use(POST); g.extrude(ring, TOP - 0.34, TOP, { bottom: true, topMat: DECK, holes: hi ? [hole] : [] });
  // edge beam on square columns with haunched heads, cross beams back to the piers
  g.use(POST); const line = edge(INN, hi ? 5 : 2); for (let i = 0; i + 3 < line.length; i += 2) beam(g, [line[i]!, TOP - 0.52, line[i + 1]!], [line[i + 2]!, TOP - 0.52, line[i + 3]!], 0.36, 0.36, [0, 1, 0], false);
  for (const q of COLUMNS) {
    g.use(POST); g.box(q.x, (TOP - 0.7) / 2 + 0.05, q.z, 0.42, TOP - 0.7, 0.42, 'yY'); if (q.to) beam(g, [q.x, TOP - 0.52, q.z], [q.to[0], TOP - 0.52, q.to[1]], 0.3, 0.36, [0, 1, 0], false); if (!hi) continue;
    const flank = Math.abs(q.x) > 22.5 && q.z < DS - DR, D: V2 = flank ? [0, 1] : q.z > DS - 0.5 ? [1, 0] : [Math.sign(-q.x) * 0.7, 0.7]; for (const s of [-1, 1]) { const a = (o: number, y: number, e: number): V3 => [q.x + D[0] * s * o - D[1] * e, y, q.z + D[1] * s * o + D[0] * e]; const t = s > 0 ? 1 : -1, A = a(0.2, TOP - 1.25, 0.17 * t), B = a(0.2, TOP - 1.25, -0.17 * t), C = a(0.75, TOP - 0.7, -0.17 * t), E = a(0.75, TOP - 0.7, 0.17 * t); g.quad(B, A, E, C); const T = a(0.2, TOP - 0.7, 0.17 * t), V = a(0.2, TOP - 0.7, -0.17 * t); g.face3(A, T, E); g.face3(B, C, V); }
    if (q.yellow) { g.use(SAFETY); g.box(q.x, 0.62, q.z, 0.5, 1.1, 0.5, 'y'); }
  }
  const guard = edge(0.12, hi ? 5 : 2), last = guard.length - 2; /* open where the footbridge begins */ lattice(g, [...guard.slice(0, last), DE - 0.12, BR.z1 - 0.13], TOP, 1.12, GREEN, { lo: !hi }); lattice(g, [DE - 0.12, BR.z0 + 0.13, DE - 0.12, DN], TOP, 1.12, GREEN, { lo: !hi }); for (const s of [-1, 1]) lattice(g, s < 0 ? [-HX - 0.8, DN + 0.12, DW + 0.12, DN + 0.12] : [DE - 0.12, DN + 0.12, HX + 0.8, DN + 0.12], TOP, 1.12, GREEN, { lo: !hi, strut: false }); if (!hi) return;
  // stair up through the terrace, its gate and rails
  const f = Face.from(ST.x1, ST.z0, ST.x1, ST.z1), rise = (TOP - 0.15) / ST.n, tr = (ST.x1 - ST.x0) / ST.n; g.use(DECK); steps(g, f, 0, ST.z1 - ST.z0, 0.15, ST.n, rise, tr); g.use(GREEN);
  for (const z of [ST.z0 + 0.04, ST.z1 - 0.04]) { for (const h of [0.45, 0.95]) beam(g, [ST.x0 + 0.1, 0.25 + h, z], [ST.x1, TOP + h, z], 0.05, 0.05, [0, 1, 0], false); for (let i = 0; i <= 5; i++) { const t = (i + 0.1) / 5.2, x = lerp(ST.x0, ST.x1, t), y = lerp(0.2, TOP, t); g.box(x, y + 0.45, z, 0.05, 1.05, 0.05, 'yY'); } }
  lattice(g, [ST.x0 - 0.3, ST.z0 - 1.5, ST.x0 - 0.02, ST.z0 - 0.04], 0.15, 1.15, GREEN, { cell: 0.27, strut: false }); /* the gate, folded back */ lattice(g, [ST.x1, ST.z0 - 0.1, ST.hole - 0.05, ST.z0 - 0.1, ST.hole - 0.05, ST.z1 + 0.1, ST.x1, ST.z1 + 0.1], TOP, 1.05, GREEN, { strut: false });
  // flags along the edge (tables and umbrellas come and go with the season: shared/landmark-tables.ts)
  ([[DW + 0.35, 9, -1, 0.2, 'canada'], [DW + 0.35, 24, -1, 0.1, 'toronto'], [DW + 0.35, 39, -1, 0.25, 'canada'], [-24.2, 55, -0.8, 0.5, 'toronto'], [-9, DS - 0.35, -0.9, 0.3, 'toronto'], [2, DS - 0.35, -0.95, 0.2, 'canada'], [13, DS - 0.35, -0.9, 0.3, 'toronto'], [22.6, 55, -0.85, 0.4, 'canada'], [DE - 0.35, 30, -0.4, 0.8, 'toronto']] as const).forEach(([x, z, a, b, k]) => { const l = Math.hypot(a, b); flagOnPole(g, x, TOP, z, 3.5, 0.82, [a / l, b / l], k); });
  // at street level: lattice with a gap for every second bay, cedar tubs
  for (const [a, b] of RAILS) lattice(g, [DW + 0.5, a, DW + 0.5, b], 0.15, 1.05, GREEN, { strut: false }); for (const z of [-42.6, -38.6, -34.6, -30.6, -23.6, -19.6, -11.6, -7.6]) planter(g, DW + 1.05, 0.15, z, 0.62, 0.95);
}
const RAILS: V2[] = [[-43.2, -29.8], [-24.4, -18.6], [-12.4, -6.4]];

/** Blue footbridge from the terrace over Lower Jarvis Street to the upper level across the way. */
function bridge(g: Geo, hi: boolean): void {
  const { x0, x1, z0, z1, y, th } = BR, zc = (z0 + z1) / 2, n = hi ? 12 : 5, a0 = x0 + 0.3, a1 = x1 - 0.45, rise = 3.1; g.use(BLUE); g.box((x0 + x1) / 2, y - th / 2 - 0.02, zc, x1 - x0, th, z1 - z0 - 0.3); g.use(REDWAY); g.box((x0 + x1) / 2, y - 0.01, zc, x1 - x0, 0.04, z1 - z0 - 0.35, 'yxX');
  for (const z of [z0, z1]) { const P = (t: number): V3 => [lerp(a0, a1, t), y - th + 4 * rise * t * (1 - t), z]; g.use(BLUE); for (let i = 0; i < n; i++) beam(g, P(i / n), P((i + 1) / n), 0.26, 0.34, [0, 1, 0], false); if (hi) { for (let i = 1; i < n; i++) { const p = P(i / n); if (p[1] > y + 0.4) g.box(p[0], (p[1] + y - th) / 2, z, 0.07, p[1] - y + th, 0.07, 'yY'); } for (const h of [0.55, 1.08]) beam(g, [x0 - 0.1, y + h, z + (z === z0 ? 0.2 : -0.2)], [x1, y + h, z + (z === z0 ? 0.2 : -0.2)], 0.06, 0.05, [0, 1, 0], false); for (let i = 0; i <= 48; i++) { const x = lerp(x0 - 0.05, x1 - 0.1, i / 48); g.box(x, y + 0.52, z + (z === z0 ? 0.2 : -0.2), 0.025, 1.04, 0.025, 'yY'); } }
    g.use(POST); g.box(x1 - 0.55, (y - th) / 2 + 0.05, z, 0.42, y - th - 0.02, 0.42, 'yY'); g.box(x0 - INN, (TOP + y - th) / 2, z, 0.3, Math.max(0.05, y - th - TOP), 0.3, 'yY'); }
  if (!hi) return; g.use(BLUE); beam(g, [x1 - 0.55, y - th - 0.14, z0], [x1 - 0.55, y - th - 0.14, z1], 0.3, 0.24, [0, 1, 0], false); for (const t of [0.36, 0.5, 0.64]) { const p = lerp(a0, a1, t), h = y - th + 4 * rise * t * (1 - t); beam(g, [p, h, z0], [p, h, z1], 0.12, 0.14, [0, 1, 0], false); }
  const k = 5; g.use(DECK); steps(g, new Face([x0 + 0.02, 0, z0 + 0.2], 0, 1, z1 - z0 - 0.4), 0, z1 - z0 - 0.4, TOP, k, (y + 0.01 - TOP) / k, 0.3); // up from the terrace
  const w = Face.from(x1 - 0.04, z0, x1 - 0.04, z1), b = w.sub(0, w.len, y); g.use(BLUE); slab(g, b, 0.2, 0, 2.8, 2.75, -0.06, 0.14, 'b'); doors(g, b, 0.45, 2.55, 2.35, 2, { frame: L.frameDark, glass: GL.lobby, pull: L.alu, d: 0.15 });
}

/** Chimneys of the boiler house behind the front gable. */
function chimneys(g: Geo, hi: boolean): void {
  for (const [x, w, y] of [[3.9, 1.9, 25.1], [-2.9, 1.6, 24.2]] as const) { g.use(BRICK); g.box(x, (20.5 + y) / 2, -50.66, w, y - 20.5, w, 'yY'); g.use(DARK); g.box(x, y - 0.12, -50.66, w + 0.28, 0.24, w + 0.28); if (hi) { g.box(x, y - 0.75, -50.66, w + 0.14, 0.16, w + 0.14); g.use(VOID); g.box(x, y + 0.01, -50.66, w - 0.5, 0.03, w - 0.5, 'y'); } }
  g.use(M.galvanised); g.cylinder([-2.9, 24.2, -50.66], [-2.9, 26.3, -50.66], 0.3, 0.3, hi ? 12 : 5, 'top'); if (hi) { g.lathe(-2.9, -50.66, [[0.3, 25.9], [0.42, 26.0], [0.42, 26.35], [0.3, 26.45]], 12); }
}

function build(hi: boolean): Geo {
  const g = new Geo(); roof(g, hi); lanternWalls(g, hi); front(g, hi); for (const s of [-1, 1]) { pavilion(g, s, hi); flank(g, s, hi); } gutter(g, hi); lakeEnd(g, hi); terrace(g, hi); bridge(g, hi); chimneys(g, hi); return clean(g);
}

const W = worldRing(K.ox, K.oz, K.yaw), box = (x: number, z: number, w: number, d = w) => ringRect(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
const solid = (): number[][] => [
  ringRect(-PX, CZ, PX, -44.4), ...[-1, 1].flatMap((s) => [...Array.from({ length: 15 }, (_, i) => box(s * (HX + 0.375), pierZ(i + 1), 0.79, 1.42)), box((s * (19.9 + PX)) / 2, 51.45, PX - 19.9, 2.4), ...K.south.map((x) => box(s * x, (ZS + SZ) / 2, x < 3 ? 0.52 : 1.5, SZ - ZS))]),
  ringRect(9.45, ZS - 0.1, 14, ZS + 0.4), ringRect(15.7, ZS - 0.1, 19.8, ZS + 0.4), ...COLUMNS.map((c) => box(c.x, c.z, c.yellow ? 0.5 : 0.42)), ringRect(ST.x0 - 0.1, ST.z0 - 0.05, ST.x1, ST.z1 + 0.05), ...RAILS.map(([a, b]) => railRing(DW + 0.5, a, DW + 0.5, b)),
  ...[-41, -36.8, -32.4, -21.6, -9.6].map((z) => box(DW + 2.35, z, 1.5, 1.7)), ...[BR.z0, BR.z1].map((z) => box(BR.x1 - 0.55, z, 0.42)),
].map(W);

const warm: V3 = [1, 0.8, 0.56], wash = (x: number, y: number, z: number, i: number, range: number): PropLight => ({ pos: [x, y, z], color: warm, intensity: i, range });
export const stLawrenceMarket: LandmarkDef = {
  id: 'st-lawrence-market', name: 'St. Lawrence Market', blurb: 'The market hall of 1904 grew round the front of the old City Hall of 1845, which still looks out of its brick gable. Fish, cheese and peameal bacon sandwiches are sold here six days a week.',
  x: K.ox, z: K.oz, yaw: K.yaw, clear: [ringCircle(784.1, 40.2, 3, 8)], view: lookFrom(752, -27, 778, 4),
  build: () => ({ geo: build(true), far: build(false), solid: solid(), lights: [
    wash(-5.5, 13.6, -55, 26, 13), wash(5.5, 13.6, -55, 26, 13), wash(0, 4.6, -54.6, 14, 9), ...[-1, 1].flatMap((s) => [wash(s * 23.4, 8.4, -48.5, 20, 11), wash(s * 23, 8.6, -30, 24, 15), wash(s * 23, 8.6, -8, 24, 15), wash(s * 23.4, 3.1, 16, 12, 11), wash(s * 23.4, 3.1, 38, 12, 11)]), wash(-8.6, 3.1, 54.4, 12, 11), wash(9, 3.1, 54.4, 12, 11),
  ] }),
};
