/**
 * Hockey Hall of Fame: the head branch of the Bank of Montreal, 1885, by Frank Darling. Weathered sandstone on a rock-faced plinth; two temple fronts with
 * deep piers and arched windows meet in a cut-off corner with the portal, above it an attic with a dormer, balustrades, stone obelisks and the glazed
 * octagon over the dome of the banking hall. West of it the narrow manager's house with its tall chimney. Plan and heights from the city model, proportions
 * from photographs; the carving is lumps of the right size, not a copy. Model axes: x east, z south, origin in the middle of the hall.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { arcade, joints, pediment, spans } from './classic.ts';
import { railRing } from './dress.ts';
import { PROFILE, Face, TAU, arch, archivolt, band, beam, boss, circle, clean, inset, lerp, lookFrom, rect, reveal, ringCircle, sheet, skirt, slab, steps, sweep, worldRing } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { classic, garland, hash, lump, modillions } from './masonry.ts';
import { GL, L, litGlass } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const m = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.hh.${n}`, { color, rough, ...o });
const STONE = m('stone', [0.76, 0.69, 0.55], 0.9, { tex: 'limestone' }), WORN = m('stone.worn', [0.57, 0.505, 0.395], 0.92, { tex: 'limestone' }), ROCK = m('stone.rock', [0.6, 0.54, 0.43], 0.95, { tex: 'rock' }), SOOT = m('stone.soot', [0.28, 0.25, 0.205], 0.95, { tex: 'limestone' });
const LEAD = m('lead', [0.46, 0.48, 0.5], 0.6), ROOF = m('roof', [0.42, 0.41, 0.39], 0.95, { tex: 'roof_gravel' }), SASH = m('sash', [0.09, 0.12, 0.115], 0.5), DOOR = m('door', [0.27, 0.045, 0.085], 0.42, { coat: 0.4 }), PLATE = m('plate', [0.17, 0.2, 0.25], 0.5), GILT = m('letters', [0.92, 0.8, 0.52], 0.5, { emissive: [1, 0.82, 0.5], emit: 0.7, channel: Emit.Night });
const BLUE = m('banner', [0.05, 0.145, 0.36], 0.65), ICE = m('banner.white', [0.82, 0.84, 0.86], 0.65), INK = m('banner.brown', [0.3, 0.19, 0.11], 0.7);
const CREAM = m('railing', [0.76, 0.7, 0.5], 0.5, { coat: 0.2 }), BLIND = m('blind', [0.66, 0.55, 0.4], 0.8), JET = m('granite', [0.17, 0.17, 0.18], 0.35, { tex: 'granite' }), STEP = m('step', [0.36, 0.36, 0.36], 0.8, { tex: 'granite' });
const { sash, capital, anthemion, scrolls } = classic({ stone: STONE, worn: WORN, soot: SOOT, frame: SASH });

/** Pavement (a little below it), top of the plinth, sill and springing of the big windows, underside of the entablature, top of the cornice, attic, balustrade on it. */
const Y0 = 0.1, PL = 2.1, SILL = 4.72, SPR = 7.62, ARC = 9.1, TOP = 11.2, ATT = 14.75, BAL = 15.65;
/** The plane of the piers: from the manager's house along Front Street, across the corner, up Yonge Street. The attic wall behind it. */
const OUT = [-9.42, 9.98, 3.97, 9.98, 10.12, 5.02, 10.12, -9.98], AT = [-9.42, 9.24, 4.15, 9.24, 9.38, 5.04, 9.38, -9.98];
const edge = (r: number[], i: number) => Face.from(r[i * 2]!, r[i * 2 + 1]!, r[i * 2 + 2]!, r[i * 2 + 3]!), FRONT = edge(OUT, 0), CORNER = edge(OUT, 1), YONGE = edge(OUT, 2);
/** Piers of the two fronts, middles of the gables, middle of the corner, depth of the wall behind the piers. */
const PF: V2[] = [[0, 1.25], [3.19, 4.33], [6.27, 7.4], [9.34, 10.48], [12.42, 13.39]], PY: V2[] = [[0, 1.16], [3.09, 4.22], [6.17, 7.31], [9.24, 10.38], [12.32, 15]], GF = 8.35, GY = 5.05, GW = 4.5, C = CORNER.len / 2, DEEP = 1.28;
const xz = (f: Face, u: number, d: number): [number, number] => { const p = f.p(u, 0, d); return [p[0], p[2]]; };

/** Rock-faced courses between a plain foot and a moulded top. */
function plinth(g: Geo, f: Face, hi: boolean, seed: number): void {
  g.use(ROCK); g.quad(f.p(0, Y0), f.p(f.len, Y0), f.p(f.len, PL), f.p(0, PL)); g.use(WORN); slab(g, f, 0, 1.9, f.len, PL, 0, 0.14); if (!hi) return;
  slab(g, f, 0, Y0, f.len, 0.56, 0, 0.16, 'b'); slab(g, f, 0, 1.82, f.len, 1.9, 0, 0.07, 't'); g.use(ROCK);
  for (let r = 0; r < 2; r++) { const v0 = 0.6 + r * 0.62, v1 = v0 + 0.58, n = Math.max(1, Math.round(f.len / (1.3 + 0.25 * r))), w = f.len / n; for (let i = 0; i < n; i++) { const a = i * w + 0.02, b = a + w - 0.04, d = 0.06 + 0.06 * hash(seed + i, r), k = 0.08, P = (u: number, v: number, q: number) => f.p(u, v, q), A = P(a, v0, 0), B = P(b, v0, 0), D = P(b, v1, 0), E = P(a, v1, 0), a1 = P(a + k, v0 + k, d), b1 = P(b - k, v0 + k, d), d1 = P(b - k, v1 - k, d), e1 = P(a + k, v1 - k, d); g.quad(a1, b1, d1, e1); g.quad(A, B, b1, a1); g.quad(e1, d1, D, E); g.quad(A, a1, e1, E); g.quad(b1, B, D, d1); } }
}
/** What hangs in the windows: a hockey sweater, or two crossed sticks over a puck; w = half the width of the cloth. */
function banner(g: Geo, f: Face, uc: number, v0: number, v1: number, w: number, d: number, sweater: boolean, ground: number, ink: number): void {
  const at = (l: V2[], o: number) => sheet(g, f, l.map(([u, v]) => [uc + u * w, lerp(v0, v1, v)] as V2), [], d + o); g.use(ground); g.quad(f.p(uc - w, v0, d), f.p(uc + w, v0, d), f.p(uc + w, v1, d), f.p(uc - w, v1, d)); g.use(ink);
  if (sweater) { at([[-0.46, 0.26], [0.46, 0.26], [0.46, 0.62], [0.72, 0.4], [0.92, 0.49], [0.6, 0.78], [0.2, 0.84], [0, 0.78], [-0.2, 0.84], [-0.6, 0.78], [-0.92, 0.49], [-0.72, 0.4], [-0.46, 0.62]], 0.006); g.use(ground); at([[-0.46, 0.32], [0.46, 0.32], [0.46, 0.37], [-0.46, 0.37]], 0.012); at([[-0.17, 0.47], [0.17, 0.47], [0.17, 0.66], [-0.17, 0.66]], 0.012); g.use(ink); for (const v of [0.12, 0.17]) at([[-0.8, v], [0.8, v], [0.8, v + 0.02], [-0.8, v + 0.02]], 0.006); return; }
  for (const s of [-1, 1]) { const q = (l: V2[]) => at(s > 0 ? l : l.map(([u, v]) => [-u, v] as V2).reverse(), s > 0 ? 0.006 : 0.009); q([[-0.62, 0.22], [-0.52, 0.22], [0.56, 0.86], [0.46, 0.86]]); q([[-0.95, 0.2], [-0.54, 0.2], [-0.5, 0.255], [-0.93, 0.255]]); } at(Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * TAU; return [0.24 * Math.cos(t), 0.2 + 0.035 * Math.sin(t)] as V2; }), 0.006);
}
/** Between two piers, set back: a pair of small lights, carved panel, sill, tall arched window. */
function bay(g: Geo, f: Face, a: number, b: number, hi: boolean, seed: number): void {
  const uc = (a + b) / 2, r = 0.62, W = f.sub(0, f.len, 0, -DEEP), big = arch(uc - r, SILL, uc + r, SPR, r, hi ? 10 : 4), low = [-1, 1].map((s) => rect(uc + s * 0.43 - 0.29, 2.34, uc + s * 0.43 + 0.29, 3.42)), glass = litGlass(0.3 + 0.65 * hash(seed, 5));
  g.use(STONE); sheet(g, W, rect(a, PL, b, ARC), hi ? [big, ...low] : []); g.quad(f.p(a, ARC, -DEEP), f.p(b, ARC, -DEEP), f.p(b, ARC, 0), f.p(a, ARC, 0)); g.use(WORN); g.quad(f.p(a, PL, 0), f.p(b, PL, 0), f.p(b, PL, -DEEP), f.p(a, PL, -DEEP));
  if (!hi) { g.use(glass); sheet(g, W, big, [], 0.04); g.use(STONE); slab(g, W, a, SILL - 0.24, b, SILL, 0, 0.36, 'lr'); return; }
  const D = 0.26, pane = (loop: V2[], t: number, mat: number) => { g.use(STONE); reveal(g, W, loop, 0, -D); g.use(mat); sheet(g, W, loop, [], -D); g.use(SASH); band(g, W, loop, inset(loop, t), 0.05 - D); };
  pane(big, 0.08, glass); banner(g, W, uc, SILL + 0.08, SPR - 0.24, r - 0.09, 0.012 - D, seed % 2 === 0, seed % 3 ? BLUE : ICE, seed % 3 ? ICE : BLUE); for (const l of low) pane(l, 0.05, GL.dim); g.use(WORN); slab(g, W, uc - r, SPR - 0.17, uc + r, SPR + 0.03, -D, -0.08, 'lr'); g.use(SASH); slab(g, W, uc - 0.03, SPR, uc + 0.03, SPR + r - 0.06, -D, 0.05 - D, 'tb'); slab(g, W, uc - r, 6.1, uc + r, 6.16, -D, 0.05 - D, 'lr');
  // moulded arch on its little piers, sill cornice, diamond, fruit, colonnettes beside the small lights
  g.use(STONE); archivolt(g, W, uc, SPR, r, 0.32, 0.1, 10, SPR, true); archivolt(g, W, uc, SPR, r + 0.06, 0.09, 0.14, 10); for (const s of [-1, 1]) { const q = uc + s * (r + 0.16); slab(g, W, q - 0.16, SILL, q + 0.16, SPR - 0.2, 0, 0.13, 'tb'); slab(g, W, q - 0.18, SPR - 0.2, q + 0.18, SPR, 0, 0.2); slab(g, W, q - 0.18, SILL, q + 0.18, SILL + 0.24, 0, 0.18, 'b'); }
  slab(g, W, a, SILL - 0.24, b, SILL - 0.06, 0, 0.3, 'lr'); slab(g, W, a, SILL - 0.06, b, SILL, 0, 0.36, 'lr'); slab(g, W, a, 4.0, b, 4.06, 0, 0.16, 'lr'); boss(g, W, [[uc - 0.34, 4.27], [uc, 4.13], [uc + 0.34, 4.27], [uc, 4.41]], 0, 0.07); scrolls(g, W, uc - 0.75, uc + 0.75, 3.74, 0.5, 0, WORN); g.use(JET); for (const q of [-0.82, 0, 0.82]) slab(g, W, uc + q - 0.09, 2.3, uc + q + 0.09, 3.46, 0, 0.12); g.use(STONE); slab(g, W, a, PL, b, 2.3, 0, 0.16, 'lrb');
}
/** Temple front: plinth, five deep piers with carved hangings, four bays. */
function flank(g: Geo, f: Face, piers: V2[], hi: boolean, seed: number): void {
  plinth(g, f, hi, seed); for (let i = 0; i < 4; i++) bay(g, f, piers[i]![1], piers[i + 1]![0], hi, seed + i);
  piers.forEach(([a, b], i) => {
    const last = b - a > 2, e = last ? a + 1.14 : b, uc = (a + e) / 2, w = e - a, o = last ? 0.1 : 0, cv = ARC - 0.86; g.use(STONE); g.quad(f.p(a, PL), f.p(b, PL), f.p(b, ARC), f.p(a, ARC));
    if (i) g.quad(f.p(a, PL, -DEEP), f.p(a, PL), f.p(a, ARC), f.p(a, ARC, -DEEP)); if (i < 4) g.quad(f.p(b, PL), f.p(b, PL, -DEEP), f.p(b, ARC, -DEEP), f.p(b, ARC)); if (last) slab(g, f, a, PL, e, ARC, 0, o, 'tb'); capital(g, f, uc, w, cv, 0.86, o + 0.02, hi); if (!hi) return;
    // capital and foot go round the sides of the pier
    if (i) capital(g, Face.from(...xz(f, a, -DEEP), ...xz(f, a, 0)), DEEP / 2, DEEP * 0.86, cv, 0.86, 0.01, hi, WORN, false); if (i < 4) capital(g, Face.from(...xz(f, b, 0), ...xz(f, b, -DEEP)), DEEP / 2, DEEP * 0.86, cv, 0.86, 0.01, hi, WORN, false);
    g.use(WORN); for (const [v0, v1, d] of [[PL, 2.32, 0.13], [2.32, 2.44, 0.09], [2.44, 2.6, 0.05]] as const) slab(g, f, a - (i ? d : 0), v0, e + (i < 4 || last ? d : 0), v1, last ? 0 : -DEEP * 0.98, o + d, 'b'); garland(g, f, uc, 6.15, 8.05, 0.52, o);
  });
}

/** Architrave, frieze and the cornice on dentils and brackets, over both fronts and the corner. */
function entablature(g: Geo, hi: boolean): void {
  g.use(STONE); if (!hi) { sweep(g, OUT, false, [[0, ARC], [0.05, ARC], [0.05, 10.5], [0.88, 10.8], [0.88, TOP - 0.06], [0, TOP]]); return; }
  sweep(g, OUT, false, [[0, 0], [0.02, 0], [0.02, 0.2], [0.06, 0.2], [0.06, 0.42], [0.13, 0.47], [0.13, 0.58], [0.01, 0.6], [0.01, 1.32]], ARC); g.use(WORN); sweep(g, OUT, false, [[0.01, 0], [0.1, 0.03], [0.1, 0.2], [0.16, 0.22], [0.16, 0.41], [0.74, 0.43], [0.74, 0.6], [0.84, 0.68], [0.88, 0.76], [0, 0.8]], 10.4);
  g.use(STONE); modillions(g, OUT, false, 10.46, 0.1, 0.18, 0.13, 0.12, 0.24); modillions(g, OUT, false, 10.64, 0.16, 0.66, 0.18, 0.2, 0.54);
  // the middle of the corner steps forward and carries the carved frieze
  const e = [...xz(CORNER, C - 2.2, 0), ...xz(CORNER, C - 2.2, 0.12), ...xz(CORNER, C + 2.2, 0.12), ...xz(CORNER, C + 2.2, 0)]; g.use(STONE); sweep(g, e, false, [[0, ARC], [0.03, ARC], [0.03, 9.3], [0.07, 9.3], [0.07, 9.52], [0.13, 9.57], [0.13, 9.68], [0, 9.7], [0, 10.38]], 0, false); g.cap(e, ARC, false); scrolls(g, CORNER, C - 1.95, C + 1.95, 10.05, 0.62, 0.13, STONE);
}
/** Gable of a temple front with brackets and dentils under its slopes; the roof runs back to the attic wall. */
function gable(g: Geo, f: Face, uc: number, hi: boolean): void {
  const v = TOP - 0.06, rise = 2.42, p = 0.88, w = GW + p, h = rise + 0.08, k = Math.hypot(w, h), up: V3 = [0, 1, 0]; pediment(g, f, uc - GW, uc + GW, v, rise, 0.76, { stone: WORN, field: STONE, roof: LEAD }, { proj: p, set: -0.03, lo: !hi }); if (!hi) return;
  for (const s of [-1, 1]) {
    const at = (t: number, o: number, d: number): V3 => f.p(uc + s * (w * (1 - t) + (o * h) / k), v + 0.02 + h * t + (o * w) / k, d); g.use(LEAD); beam(g, at(-0.01, 0.145, 0.43), at(1, 0.145, 0.43), p + 0.06, 0.14, up); // (the lead edge closes the gap below the roof)
    g.use(WORN); beam(g, at(0.09, -0.36, 0.16), at(1, -0.36, 0.16), 0.3, 0.17, up, false); g.use(STONE); for (let i = 0; i < 10; i++) { const t = 0.1 + i * 0.09; beam(g, at(t, -0.18, 0.66), at(t + 0.035, -0.18, 0.66), 0.36, 0.17); } for (let i = 0; i < 19; i++) { const t = 0.16 + i * 0.044; beam(g, at(t, -0.5, 0.13), at(t + 0.022, -0.5, 0.13), 0.22, 0.13, up); }
  }
}
/** Ring of moulding lying on a wall. */
function ringOn(g: Geo, f: Face, uc: number, vc: number, r0: number, r1: number, d: number, n = 14): void { const a = circle(uc, vc, r1, n), b = circle(uc, vc, r0, n); boss(g, f, a, 0, d, [], false); band(g, f, a, b, d); reveal(g, f, b, d, 0); }
function volute(g: Geo, f: Face, uc: number, vc: number, r: number, d: number): void { g.use(STONE); ringOn(g, f.sub(0, f.len, 0, d - 0.03), uc, vc, r * 0.62, r, 0.06, 10); g.use(WORN); lump(g, f, uc, vc, d, r * 0.36, r * 0.36, 0.09); }
/** Two slopes lying as thick slabs on a small gable of the wall f, from the depth d1 back to d0, and its field at d. */
function gablet(g: Geo, f: Face, uc: number, k: number, v: number, rise: number, d0: number, d1: number, d: number, over: number, t: number): void {
  g.use(STONE); sheet(g, f, [[uc - k, v], [uc + k, v], [uc, v + rise]], [], d); g.use(WORN); const dm = (d0 + d1) / 2, r = (rise * (k + over)) / k; for (const s of [-1, 1]) beam(g, f.p(uc + s * (k + over), v + rise - r + t * 0.4, dm), f.p(uc, v + rise + t * 0.4, dm), d1 - d0, t); g.use(LEAD); for (const s of [-1, 1]) { const a = (e: number) => f.p(uc + s * (k + over), v + rise - r + t * 0.95, e), b = (e: number) => f.p(uc, v + rise + t * 0.98, e); if (s < 0) g.quad(a(d0), a(d1), b(d1), b(d0)); else g.quad(a(d1), a(d0), b(d0), b(d1)); }
}
/** Small temple on the attic: window or round light between consoles, shell above, its own gable, scrolls leaning against it. */
function dormer(g: Geo, f: Face, uc: number, w: number, d: number, tall: boolean, hi: boolean): void {
  const v1 = tall ? 14.62 : 13.9, k = w / 2, F = f.sub(0, f.len, 0, d); g.use(STONE); slab(g, f, uc - k, TOP - 0.1, uc + k, v1, 0, d, 'tb'); g.use(WORN); slab(g, f, uc - k - 0.14, v1, uc + k + 0.14, v1 + 0.16, 0, d + 0.16); gablet(g, f, uc, k, v1 + 0.16, w * 0.36, -0.6, d + 0.24, d + 0.02, 0.2, 0.16);
  if (!hi) { g.use(GL.dim); sheet(g, F, tall ? rect(uc - 0.46, 11.75, uc + 0.46, 13.1) : circle(uc, 12.7, 0.34, 6), [], 0.03); return; }
  if (tall) {
    anthemion(g, F, uc, v1 + w * 0.36 + 0.3, 0.55, -0.1, WORN); const l = rect(uc - 0.46, 11.75, uc + 0.46, 13.1); g.use(GL.dim); sheet(g, F, l, [], 0.012); g.use(L.frameWhite); band(g, F, l, inset(l, 0.07), 0.04); slab(g, F, uc - 0.46, 12.4, uc + 0.46, 12.47, 0.012, 0.05, 'lr'); g.use(STONE); archivolt(g, F, uc, 13.35, 0.5, 0.2, 0.12, 10, 11.55, true); slab(g, F, uc - 0.5, 13.12, uc + 0.5, 13.34, 0, 0.1, 'lr'); g.use(SOOT); sheet(g, F, arch(uc - 0.49, 13.35, uc + 0.49, 13.36, 0.47, 9), [], 0.02); anthemion(g, F, uc, 13.32, 0.42, 0.03, STONE);
    for (const s of [-1, 1]) { const q = uc + s * (k - 0.17); g.use(STONE); slab(g, F, q - 0.15, TOP + 0.3, q + 0.15, v1, 0, 0.13, 'tb'); g.use(WORN); garland(g, F, q, 13, v1 - 0.12, 0.27, 0.12); slab(g, F, q - 0.2, TOP, q + 0.2, TOP + 0.32, 0, 0.18, 'b'); }
  } else { g.use(GL.dim); sheet(g, F, circle(uc, 12.7, 0.34, 14), [], 0.012); g.use(STONE); ringOn(g, F, uc, 12.7, 0.34, 0.52, 0.09); for (const s of [-1, 1]) slab(g, F, uc + s * (k - 0.16) - 0.14, TOP + 0.25, uc + s * (k - 0.16) + 0.14, v1, 0, 0.12, 'tb'); }
  for (const s of [-1, 1]) { const q = uc + s * k, y = 12.32, P: V2[] = [[0, 0], [1.05, 0], [1.06, 0.55], [0.66, 0.72], [0.34, 1.05], [0.17, 1.6], [0, 1.7]].map(([a, b]) => [q + s * a!, y + b!]); g.use(WORN); boss(g, f, s > 0 ? P : P.reverse(), 0, d * 0.7); volute(g, f, q + s * 0.68, y + 0.36, 0.34, d * 0.7 + 0.02); }
}
/** Balusters cut from flat stone, seen from both sides, between solid dies. */
function pierced(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, hi: boolean, dies = 3.4): void {
  const t = 0.13, h = v1 - v0, a = v0 + h * 0.15, b = v1 - h * 0.17, k = b - a, both = (p0: number, q0: number, p1: number, q1: number, d: number) => { slab(g, f, p0, q0, p1, q1, -d, d); g.quad(f.p(p1, q0, -d), f.p(p0, q0, -d), f.p(p0, q1, -d), f.p(p1, q1, -d)); }; g.use(WORN); both(u0, v0, u1, a, t); both(u0, b, u1, v1, t * 1.35);
  const n = Math.max(1, Math.round((u1 - u0) / dies)); for (let i = 0; i <= n; i++) { const u = lerp(u0 + 0.16, u1 - 0.16, i / n); both(u - 0.17, v0 + 0.01, u + 0.17, b + 0.02, t * 1.12); }
  if (!hi) { g.use(SOOT); g.quad2(f.p(u0, a), f.p(u1, a), f.p(u1, b), f.p(u0, b)); return; }
  g.use(STONE); const nb = Math.round((u1 - u0) / 0.31), w = 0.105; for (let i = 0; i < nb; i++) { const u = u0 + ((i + 0.5) * (u1 - u0)) / nb; for (const d of [0.05, -0.05]) for (const [p, q, x, y] of [[0, 0.45, 0.55, 1], [0.45, 1, 1, 0.4]] as const) { const A = f.p(u - w * x, a + k * p, d), B = f.p(u + w * x, a + k * p, d), D = f.p(u + w * y, a + k * q, d), E = f.p(u - w * y, a + k * q, d); if (d > 0) g.quad(A, B, D, E); else g.quad(B, A, E, D); } }
}
/** Stone obelisk on its die, turned by yaw. */
function obelisk(g: Geo, x: number, y: number, z: number, h: number, w: number, hi: boolean, yaw = 0): void {
  const c = Math.cos(yaw), s = Math.sin(yaw), R = (k: number): number[] => [[-1, -1], [-1, 1], [1, 1], [1, -1]].flatMap(([a, b]) => [x + ((a! * c + b! * s) * k) / 2, z + ((-a! * s + b! * c) * k) / 2]), at = (t: number) => y + h * t; g.use(WORN); g.extrude(R(w), y, at(0.34), { top: false, bottom: false }); skirt(g, R(w * 1.2), at(0.34), R(w * 1.2), at(0.4)); g.cap(R(w * 1.2), at(0.4)); if (hi) g.cap(R(w * 1.2), at(0.34), false);
  g.use(SOOT); if (hi) { skirt(g, R(w * 0.94), at(0.4), R(w * 1.02), at(0.52)); skirt(g, R(w * 1.02), at(0.52), R(w * 0.74), at(0.56)); } skirt(g, R(w * 0.74), at(hi ? 0.56 : 0.4), R(w * 0.42), at(0.95)); skirt(g, R(w * 0.42), at(0.95), R(w * 0.1), at(1)); g.cap(R(w * 0.1), at(1));
}

function attic(g: Geo, hi: boolean): void {
  const fs = [0, 1, 2].map((i) => edge(AT, i)) as [Face, Face, Face], p = (r: number[], i: number): V3 => [r[i * 2]!, TOP - 0.01, r[i * 2 + 1]!]; g.use(LEAD); for (let i = 0; i < 3; i++) g.quad(p(OUT, i), p(OUT, i + 1), p(AT, i + 1), p(AT, i)); g.use(STONE); for (const f of fs) g.quad(f.p(0, TOP - 0.02), f.p(f.len, TOP - 0.02), f.p(f.len, ATT - 0.4), f.p(0, ATT - 0.4)); g.use(WORN); sweep(g, AT, false, hi ? PROFILE.cornice(0.34, 0.42) : [[0, 0], [0.34, 0.2], [0.34, 0.42], [0, 0.43]], ATT - 0.42);
  // flat roof, walls towards the neighbours
  g.use(ROOF); g.cap([-9.42, -9.98, ...AT], ATT - 0.08); g.use(STONE); const w = Face.from(-9.42, -9.98, -9.42, 9.24), n = Face.from(9.38, -9.98, -9.42, -9.98); g.quad(w.p(0, 12.6), w.p(w.len, 12.6), w.p(w.len, ATT + 0.2), w.p(0, ATT + 0.2)); g.quad(n.p(0, Y0), n.p(n.len, Y0), n.p(n.len, ATT + 0.2), n.p(0, ATT + 0.2)); g.quad(n.p(-0.74, Y0), n.p(0, Y0), n.p(0, TOP), n.p(-0.74, TOP)); for (const f of [w, n]) { const b = f.back(-0.3); g.quad(b.p(0, ATT - 0.1), b.p(b.len, ATT - 0.1), b.p(b.len, ATT + 0.2), b.p(0, ATT + 0.2)); g.quad(f.p(0, ATT + 0.2), f.p(f.len, ATT + 0.2), f.p(f.len, ATT + 0.2, -0.3), f.p(0, ATT + 0.2, -0.3)); }
  // the glazed octagon over the dome of the banking hall
  const R = (r: number) => ringCircle(-0.6, 0, r, 8, Math.PI / 8), y0 = ATT - 0.1; g.use(WORN); g.extrude(R(5.05), y0, y0 + 0.35, { top: false, bottom: false }); g.use(LEAD); skirt(g, R(5.05), y0 + 0.35, R(4.85), y0 + 0.42); g.use(GL.clear); skirt(g, R(4.85), y0 + 0.42, R(2.2), 16.9); skirt(g, R(2.1), 16.9, R(2.1), 18.1); g.use(LEAD); skirt(g, R(2.35), 18.1, R(2.35), 18.25); skirt(g, R(2.35), 18.25, R(0.35), 18.8); g.cap(R(0.35), 18.8);
  if (hi) {
    g.lathe(-0.6, 0, [[0.18, 18.75], [0.18, 19.05], [0.32, 19.15], [0, 19.6]], 6); g.cap(R(2.35), 18.1, false); skirt(g, R(2.35), 16.86, R(2.35), 17); g.cap(R(2.35), 17); const A = R(4.85), B = R(2.2), T = R(2.12), at = (r: number[], i: number, k: number): V2 => { const j = (i + 1) % 8; return [lerp(r[i * 2]!, r[j * 2]!, k), lerp(r[i * 2 + 1]!, r[j * 2 + 1]!, k)]; };
    for (let i = 0; i < 8; i++) { const rib = (k: number, s: number): V3 => { const a = at(A, i, k), b = at(B, i, k); return [lerp(a[0], b[0], s), lerp(y0 + 0.42, 16.9, s) + 0.03, lerp(a[1], b[1], s)]; }; for (const k of [0, 0.33, 0.67]) beam(g, rib(k, 0), rib(k, 1), k ? 0.06 : 0.14, 0.07, [0, 1, 0], false); for (const s of [0.5]) beam(g, rib(0, s), rib(1, s), 0.05, 0.06, [0, 1, 0], false); for (const k of [0, 0.5]) { const a = at(T, i, k); g.box(a[0], 17.55, a[1], 0.13, 1.1, 0.13, 'yY'); } }
  }
  // balustrades: on the attic all round, on the cornice where no gable stands in front of it
  const on = fs.map((f) => f.sub(0, f.len, 0, -0.18)) as [Face, Face, Face], low = [FRONT.sub(0, FRONT.len, 0, 0.1), CORNER.sub(0, CORNER.len, 0, 0.16), YONGE.sub(0, YONGE.len, 0, 0.1)] as const; for (const [i, f] of on.entries()) pierced(g, f, 0.25, f.len - 0.25, ATT, BAL, hi, i === 1 ? 2.4 : 3.4);
  pierced(g, low[0], 0.05, 2.9, TOP - 0.02, 12.35, hi, 1.7); pierced(g, low[1], 0.3, C - 2, TOP - 0.02, 12.35, hi, 1.7); pierced(g, low[1], C + 2, CORNER.len - 0.3, TOP - 0.02, 12.35, hi, 1.7); pierced(g, low[2], 10.5, 14.85, TOP - 0.02, 12.35, hi, 1.7); g.use(STONE); for (const s of [-1, 1]) slab(g, low[1], C + s * 1.52 - 0.5, TOP - 0.02, C + s * 1.52 + 0.5, 12.35, -0.45, 0.1, 'b');
  dormer(g, fs[1], fs[1].len / 2, 2, 0.45, true, hi); dormer(g, fs[0], 1.75, 1.8, 0.35, false, hi); dormer(g, fs[2], fs[2].len - 1.95, 1.8, 0.35, false, hi);
  if (hi) for (const [f, us] of [[fs[0], [4.1, 6.9, 9.7, 13.1]], [fs[1], [0.42, fs[1].len - 0.42]], [fs[2], [0.5, 3.6, 6.3, 9, 11.2]]] as const) for (const u of us) { g.use(STONE); slab(g, f, u - 0.24, TOP, u + 0.24, ATT - 0.4, 0, 0.14, 'tb'); if (f !== fs[1]) continue; g.use(WORN); slab(g, f, u - 0.27, 12.35, u + 0.27, 12.62, 0, 0.6, 'b'); slab(g, f, u - 0.27, 12.62, u + 0.27, 13.1, 0, 0.36, 'b'); }
  const yaw = Math.atan2(CORNER.nx, CORNER.nz), ob = (f: Face, u: number): [number, number, number] => { const q = f.p(u, 0); return [q[0], ATT, q[2]]; }; for (const u of [0.1, on[1].len - 0.1]) obelisk(g, ...ob(on[1], u), 2.5, 0.68, hi, yaw); for (const [f, u] of [[on[0], 0.4], [on[0], 3.55], [on[2], on[2].len - 0.4], [on[2], on[2].len - 3.7]] as const) obelisk(g, ...ob(f, u), 2.1, 0.58, hi);
}

/** Shallow flutes of a pilaster: dark strips in front of its face. */
function flutes(g: Geo, f: Face, u: number, v0: number, v1: number, step: number, d: number): void { g.use(WORN); for (let i = -2; i <= 2; i++) { const a = u + i * step; g.quad(f.p(a - 0.014, v0, d), f.p(a + 0.014, v0, d), f.p(a + 0.014, v1, d), f.p(a - 0.014, v1, d)); } }
/** The cut-off corner: coupled fluted pilasters, the tall window with its blind, wreaths beside them. */
function corner(g: Geo, hi: boolean): void {
  const f = CORNER, B = -0.34, W = f.sub(0, f.len, 0, B), r = 0.72, vs = 7.65, win = arch(C - r, 4.9, C + r, vs, r, hi ? 12 : 4); g.use(STONE); sheet(g, W, rect(0, 4.4, f.len, ARC), hi ? [win] : []); for (const [a, b] of [[0, C - 1.5], [C + 1.5, f.len]] as const) g.quad(W.p(a, Y0), W.p(b, Y0), W.p(b, 4.4), W.p(a, 4.4)); g.quad(f.p(0, ARC, B), f.p(f.len, ARC, B), f.p(f.len, ARC, 0), f.p(0, ARC, 0));
  for (const [a, b] of [[0, 0.55], [f.len - 0.55, f.len]] as const) { g.use(STONE); slab(g, W, a, Y0, b, ARC, 0, -B, 'tb'); capital(g, W, (a + b) / 2, b - a, ARC - 0.86, 0.86, 0.36, hi); if (hi) { g.use(WORN); slab(g, W, a, 1.9, b, PL, 0, 0.48); slab(g, W, a, PL, b, 2.44, 0, 0.44, 'b'); g.use(ROCK); slab(g, W, a, Y0, b, 0.56, 0, 0.5, 'b'); } }
  for (const s of [-1, 1]) for (const o of [1.22, 1.86]) { const u = C + s * o; g.use(STONE); slab(g, W, u - 0.25, 4.5, u + 0.25, ARC - 0.5, 0, 0.32, 'tb'); capital(g, W, u, 0.5, ARC - 0.52, 0.52, 0.32, hi); if (!hi) continue; flutes(g, W, u, 5.1, ARC - 0.62, 0.088, 0.326); g.use(WORN); slab(g, W, u - 0.29, 4.5, u + 0.29, 5, 0, 0.38, 'b'); }
  if (!hi) { g.use(GL.dim); sheet(g, W, win, [], 0.03); return; }
  const D = 0.3; g.use(STONE); reveal(g, W, win, 0, -D); g.use(GL.warm); sheet(g, W, win, [], -D); banner(g, W, C, 4.9, vs - 0.24, r, 0.02 - D, false, BLIND, INK); g.use(SASH); band(g, W, win, inset(win, 0.07), 0.05 - D); g.use(WORN); slab(g, W, C - r, vs - 0.24, C + r, vs, -D, -0.05, 'lr'); g.use(STONE); archivolt(g, W, C, vs, r, 0.24, 0.13, 12, 4.9, true); archivolt(g, W, C, vs, r + 0.07, 0.08, 0.17, 12);
  for (const s of [-1, 1]) {
    g.use(STONE); const q = C + s * (r + 0.12), u = s < 0 ? 1.2 : f.len - 1.2, a = u - 0.65, b = u + 0.65; slab(g, W, q - 0.14, vs - 0.2, q + 0.14, vs, 0, 0.2); g.use(WORN); ringOn(g, W, u, 8.32, 0.3, 0.42, 0.13, 16); for (let i = 0; i < 11; i++) { const t = (i / 11) * TAU + 0.35, e = i % 2 ? 0.57 : 0.53; lump(g, W, u + Math.cos(t) * e * 0.92, 8.3 + Math.sin(t) * e, 0, 0.18, 0.17, 0.14, 5); }
    g.use(STONE); lump(g, W, u, 8.32, 0, 0.2, 0.2, 0.08, 8); for (const [v0, v1, d] of [[7.42, 7.54, 0.12], [4.32, 4.46, 0.24], [4.2, 4.32, 0.12], [3.62, 3.72, 0.09], [1.86, PL, 0.2]] as const) slab(g, W, a, v0, b, v1, 0, d, 'lr'); g.use(ROCK); slab(g, W, a, Y0, b, 0.6, 0, 0.24, 'blr'); }
}
/** Portal in front of it: arch between coupled piers, broken gable with a small temple, obelisks, studded doors at the head of five steps. */
function portal(g: Geo, hi: boolean): void {
  const P = CORNER, B = -0.34, ds = 0.46, r = 0.82, vs = 2.72, seg = hi ? 12 : 4; for (const s of [-1, 1]) for (const [o, w, d] of [[1.84, 0.27, 0.71], [1.23, 0.26, 0.6]] as const) {
    const u = C + s * o, pier = (v0: number, v1: number, k: number, skip = 'b') => slab(g, P, u - w - k, v0, u + w + k, v1, B, d + k, skip); g.use(STONE); pier(Y0, 3.9, 0, 'tb'); if (!hi) continue; g.use(WORN); pier(Y0, 0.62, 0.09); pier(0.62, 0.98, 0.05); pier(2.62, 2.78, 0.04, ''); flutes(g, P, u, 2.84, 3.46, 0.09, d + 0.006); capital(g, P, u, w * 2, 3.5, 0.4, d + 0.01, hi);
  }
  const Q = P.sub(C - 1.5, C + 1.5, 0, ds), c = 1.5; g.use(STONE); arcade(g, Q, Y0, 3.9, [[c - r, c + r]], vs, { t: ds + 0.72, seg }); for (const s of [-1, 1]) for (const [o, w, d] of [[1.84, 0.29, 0.73], [1.23, 0.28, 0.62]] as const) slab(g, P, C + s * o - w, 3.9, C + s * o + w, 4.36, 0, d, 't'); slab(g, P, C - 2.13, 3.9, C + 2.13, 4.36, B, 0.54, 't');
  if (hi) {
    archivolt(g, Q, c, vs, r, 0.25, 0.09, 14, vs, true); g.use(WORN); archivolt(g, Q, c, vs, 0.9, 0.08, 0.12, 14); g.use(JET); for (const s of [-1, 1]) slab(g, Q, c + s * 0.94 - 0.12, 0.98, c + s * 0.94 + 0.12, 2.5, 0, 0.1); g.use(WORN); for (const s of [-1, 1]) { slab(g, Q, c + s * 0.95 - 0.14, 2.5, c + s * 0.95 + 0.14, vs, 0, 0.15); slab(g, Q, c + s * 0.95 - 0.14, Y0, c + s * 0.95 + 0.14, 0.98, 0, 0.15, 'b'); scrolls(g, Q, s < 0 ? c - 0.95 : c + 0.5, s < 0 ? c - 0.5 : c + 0.95, 3.66, 0.34, 0.02); }
    g.use(STONE); boss(g, Q, [[c - 0.11, 3.44], [c + 0.11, 3.44], [c + 0.16, 3.9], [c - 0.16, 3.9]], 0, 0.2); scrolls(g, P, C - 0.95, C + 0.95, 4.13, 0.34, 0.55, STONE); }
  g.use(WORN); const cor = [...xz(P, C - 2.14, B), ...xz(P, C - 2.14, 0.74), ...xz(P, C - 1.54, 0.74), ...xz(P, C - 1.54, 0.63), ...xz(P, C + 1.54, 0.63), ...xz(P, C + 1.54, 0.74), ...xz(P, C + 2.14, 0.74), ...xz(P, C + 2.14, B)]; sweep(g, cor, false, hi ? [[0, 0], [0.05, 0.02], [0.08, 0.08], [0.22, 0.1], [0.22, 0.17], [0.27, 0.23], [0, 0.26]] : [[0, 0], [0.26, 0.1], [0.26, 0.24], [0, 0.26]], 4.34); g.use(LEAD); g.cap(cor, 4.595); if (hi) { g.use(STONE); modillions(g, [...xz(P, C - 1.5, 0.63), ...xz(P, C + 1.5, 0.63)], false, 4.33, 0, 0.07, 0.07, 0.05, 0.1); }
  // broken gable: two arms rolling up towards the little temple with the shield
  const n = hi ? 7 : 3; for (const s of [-1, 1]) {
    const at = (i: number): V2 => { const t = (i / n) * 1.5; return [C + s * (0.76 + 0.8 * Math.cos(t)), 4.66 + 0.52 * Math.sin(t)]; }; g.use(WORN); for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); beam(g, P.p(a[0], a[1], 0.42), P.p(b[0], b[1], 0.42), 0.74, 0.15); } if (!hi) continue; const loop: V2[] = [[C + s * 0.7, 4.6], [C + s * 1.52, 4.6], ...Array.from({ length: n + 1 }, (_, i) => at(i))]; g.use(STONE); boss(g, P, s > 0 ? loop : loop.reverse(), 0, 0.36); lump(g, P, C + s * 1.08, 4.82, 0.36, 0.26, 0.15, 0.1, 7); const e = at(n); volute(g, P, e[0], e[1] - 0.09, 0.17, 0.8);
    const q = P.p(C + s * 1.86, 0, 0.42); obelisk(g, q[0], 4.59, q[2], 1.4, 0.42, hi, Math.atan2(P.nx, P.nz)); }
  if (!hi) for (const s of [-1, 1]) { const q = P.p(C + s * 1.86, 0, 0.42); obelisk(g, q[0], 4.59, q[2], 1.4, 0.42, hi, Math.atan2(P.nx, P.nz)); }
  g.use(STONE); slab(g, P, C - 0.62, 4.59, C + 0.62, 5.5, -0.02, 0.5, 'b'); g.use(WORN); slab(g, P, C - 0.76, 5.5, C + 0.76, 5.62, -0.02, 0.64); gablet(g, P, C, 0.66, 5.62, 0.4, -0.02, 0.68, 0.52, 0.16, 0.12);
  if (hi) { g.use(STONE); for (const s of [-1, 1]) slab(g, P, C + s * 0.52 - 0.1, 4.6, C + s * 0.52 + 0.1, 5.5, 0.5, 0.58, 'tb'); const e = (u: number, v: number, a: number, b: number) => lump(g, P, C + u, v, 0.5, a, b, 0.1, 7); e(0, 5.02, 0.18, 0.24); e(0, 5.34, 0.11, 0.08); for (const s of [-1, 1]) { e(s * 0.3, 4.95, 0.1, 0.26); e(s * 0.29, 5.26, 0.06, 0.07); } }
  // two studded leaves in the depth of the arch, five steps down to the pavement
  const K = P.sub(0, P.len, 0, -0.72), leaf = arch(C - r, 0.98, C + r, vs, r, seg); g.use(DOOR); sheet(g, K, leaf); g.use(STEP); const S = (w: number, v: number, k: number, d0: number) => steps(g, P.sub(C - w, C + w), 0, 2 * w, v, k, 0.166, 0.3, d0); if (hi) { S(1.35, 0.15, 1, 0.96); S(1.1, 0.316, 1, 0.66); S(r, 0.482, 3, -0.24); } else steps(g, P.sub(C - 1.2, C + 1.2), 0, 2.4, 0.15, 1, 0.83, 1.2, -0.2); g.quad(P.p(C - r, 0.98, -0.2), P.p(C + r, 0.98, -0.2), P.p(C + r, 0.98, -0.72), P.p(C - r, 0.98, -0.72));
  if (!hi) return; g.use(SOOT); g.quad(K.p(C - 0.012, 0.98, 0.012), K.p(C + 0.012, 0.98, 0.012), K.p(C + 0.012, 3.52, 0.012), K.p(C - 0.012, 3.52, 0.012)); g.use(DOOR); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) { const u = C + s * (0.22 + i * 0.36), v = 1.17 + j * 0.33, top = v + 0.13; if (top > vs && Math.hypot(Math.abs(u - C) + 0.14, top - vs) > 0.78) continue; boss(g, K, rect(u - 0.145, v - 0.13, u + 0.145, top), 0, 0.03); } g.use(L.brass); for (const s of [-1, 1]) slab(g, K, C + s * 0.07 - 0.018, 1.85, C + s * 0.07 + 0.018, 2.15, 0.02, 0.09);
}

/** Windows of the manager's house, one above the other: width, sill, head. */
const LIGHTS = [[0.9, 1.6, 3.55], [0.92, 5.35, 7.55], [0.84, 9.7, 11.2]] as const;
/** The manager's house: a narrow front with a chimney breast between two rows of windows. */
function house(g: Geo, hi: boolean): void {
  const H = 12.75, ring = [-20.15, -9.8, -20.15, -4.9, -18.14, 5.95, -15.95, 5.95, -15.95, 11.32, -9.42, 11.32], line = [...ring, -9.42, 9.1], fs = Array.from({ length: 6 }, (_, i) => edge(line, i)), S = fs[4]!, W = fs[3]!, WIN = [[], [], [], [2.7], [1.15, 5.35], []]; g.use(STONE); fs.forEach((f, i) => sheet(g, f, rect(0, Y0, f.len, H), hi ? WIN[i]!.flatMap((u) => LIGHTS.map(([w, a, b]) => rect(u - w / 2, a, u + w / 2, b))) : [])); g.use(LEAD); g.cap([...ring, -9.42, -9.8], H - 0.02);
  g.use(WORN); sweep(g, line, false, hi ? PROFILE.string(0.2, 0.26) : [[0, 0], [0.18, 0.1], [0, 0.26]], 4.3); sweep(g, line, false, hi ? PROFILE.string(0.17, 0.24) : [[0, 0], [0.16, 0.1], [0, 0.24]], 9.05); sweep(g, line, false, hi ? PROFILE.cornice(0.36, 0.42) : [[0, 0], [0.36, 0.2], [0.36, 0.42], [0, 0.43]], 12.35); if (hi) sweep(g, line, false, PROFILE.plinth(0.14, 0.75), Y0);
  fs.forEach((f, i) => WIN[i]!.forEach((u, q) => { LIGHTS.forEach(([w, a, b], k) => sash(g, f, u, w, a, b, hi, { frame: [0.12, 0.18, 0.14][k]!, hood: k === 1 ? 0.62 : 0, sill: k !== 1, seed: i * 9 + q * 3 + k, panes: [1, 1] })); if (!hi) return; g.use(WORN); boss(g, f, [[u - 0.78, 8.17], [u + 0.78, 8.17], [u, 8.68]], 0, 0.24); for (const e of [-1, 1]) slab(g, f, u + e * 0.5 - 0.09, 4.62, u + e * 0.5 + 0.09, 5.2, 0, 0.26, 't'); slab(g, f, u - 0.76, 5.19, u + 0.76, 5.35, 0, 0.36); }));
  if (hi) { fs.forEach((f, i) => { if (i > 1) joints(g, f, spans(i === 5 ? 1.34 : f.len, WIN[i]!.map((u) => [u - 0.6, u + 0.6] as const)), 0.85, 4.3, 0.42, WORN, { d: 0.01 }); }); for (const [f, p, q] of [[S, 0.2, 2.3], [S, 4.15, 6.3], [W, 0.3, 5], [fs[5]!, 0.15, 1.2]] as const) scrolls(g, f, p, q, 11.98, 0.46, 0, WORN); } const a = 2.38, b = 4.02, d = 0.38, uc = (a + b) / 2;
  // chimney breast, stack with its curved lid, ramps running down to the corner stones
  g.use(STONE); slab(g, S, a, Y0, b, H + 0.05, 0, d, 'b'); g.use(WORN); for (const [v, h, o] of [[4.3, 0.26, 0.16], [9.05, 0.24, 0.13], [12.35, 0.42, 0.22]] as const) slab(g, S, a - o * 0.6, v, b + o * 0.6, v + h, 0, d + o); const box = (v0: number, v1: number, o: number, mat: number) => { g.use(mat); slab(g, S, a - o, v0, b + o, v1, -0.75 - o, d + o, 'b'); const k = S.back(-0.75 - o); g.quad(k.p(S.len - b - o, v0), k.p(S.len - a + o, v0), k.p(S.len - a + o, v1), k.p(S.len - b - o, v1)); };
  box(H, 17.1, -0.06, STONE); box(17.1, 17.24, 0.08, WORN); box(17.24, 17.5, 0.02, STONE); if (hi) { g.use(WORN); slab(g, S, a + 0.34, 13.1, b - 0.34, 16.8, d - 0.06, d + 0.02, 'b'); } const lid: V2[] = Array.from({ length: 7 }, (_, i) => { const t = 1 - i / 3; return [uc + t * 0.96, 17.5 + 0.42 * (1 - t * t)] as V2; }); g.use(LEAD); boss(g, S, lid, -0.89, d + 0.14); sheet(g, S.back(-0.89), lid.map(([u, v]) => [S.len - u, v] as V2));
  for (const s of [-1, 1]) { const u0 = s < 0 ? a : b, u1 = s < 0 ? 0.62 : S.len - 0.62, n = hi ? 6 : 3, loop: V2[] = [[u0, H - 0.05], [u1, H - 0.05], ...Array.from({ length: n + 1 }, (_, i) => { const t = 1 - i / n; return [lerp(u0, u1, t), 13.05 + 2 * (1 - t) ** 2.6] as V2; })]; g.use(WORN); boss(g, S, s > 0 ? loop : loop.reverse(), -0.42, -0.08); sheet(g, S.back(-0.42), loop.map(([u, v]) => [S.len - u, v] as V2)); const p = S.p(s < 0 ? 0.32 : S.len - 0.32, 0, -0.32); obelisk(g, p[0], H - 0.02, p[2], 2.2, 0.56, hi); } const p = W.p(0.34, 0, -0.32); obelisk(g, p[0], H - 0.02, p[2], 2, 0.5, hi);
}

/** Cast railing on a low stone kerb round the forecourt: panels of rings and bars between square posts. */
function railing(g: Geo, path: number[], hi: boolean): void {
  for (let i = 0; i + 3 < path.length; i += 2) {
    const f = Face.from(path[i]!, path[i + 1]!, path[i + 2]!, path[i + 3]!, 0.4), bar = (u0: number, v0: number, u1: number, v1: number) => g.quad2(f.p(u0, v0), f.p(u1, v0), f.p(u1, v1), f.p(u0, v1)); g.use(WORN); beam(g, f.p(-0.1, -0.13), f.p(f.len + 0.1, -0.13), 0.34, 0.26); g.use(CREAM); for (const v of hi ? [0.1, 0.8, 0.98] : [0.1, 0.98]) beam(g, f.p(0, v), f.p(f.len, v), 0.05, 0.045, [0, 1, 0], false); if (!hi) { bar(0, 0.3, f.len, 0.6); continue; }
    const n = Math.max(1, Math.round(f.len / 1.55)), w = f.len / n; for (let k = 0; k <= n; k++) { const p = f.p(k * w, 0.52); g.box(p[0], p[1], p[2], 0.07, 1.04, 0.07, 'y'); }
    for (let k = 0; k < n; k++) { const c = (k + 0.5) * w; for (const s of [-1, 1]) { bar(c + s * 0.2 - 0.013, 0.1, c + s * 0.2 + 0.013, 0.98); const u = c + s * (w / 4 + 0.1), r = 0.17, P = (q: number, z: number): V3 => f.p(u + Math.cos((q / 8) * TAU) * z, 0.45 + Math.sin((q / 8) * TAU) * z * 1.6, 0); for (let q = 0; q < 8; q++) g.quad2(P(q, r - 0.035), P(q, r), P(q + 1, r), P(q + 1, r - 0.035)); } for (const o of [-0.07, 0.07]) bar(c + o - 0.011, 0.1, c + o + 0.011, 0.8); for (const v of [0.3, 0.45, 0.6]) bar(c - 0.2, v - 0.011, c + 0.2, v + 0.011); }
  }
}

/** Names in bronze on dark plates in the friezes; `acute` = the letter that carries an accent. */
function names(g: Geo): void {
  const plate = (f: Face, uc: number, w: number, t: string, h: number, acute = -1) => { g.use(PLATE); slab(g, f, uc - w / 2, 9.76, uc + w / 2, 10.36, 0.01, 0.05); const tw = lettersWidth('roman', t, h, 0.1), u0 = uc - tw / 2, v = 10.06 - h / 2; letters(g, f, 'roman', t, u0, v, h, { depth: 0, d: 0.06, face: GILT, track: 0.1 }); if (acute < 0) return; const a = u0 + lettersWidth('roman', t.slice(0, acute), h, 0.1) + h * 0.36, q = (u: number, y: number): V3 => f.p(a + h * u, v + h * y, 0.06); g.use(GILT); g.quad(q(0, 1.07), q(0.1, 1.07), q(0.34, 1.3), q(0.18, 1.3)); };
  plate(FRONT, GF, 6.2, 'HOCKEY HALL OF FAME', 0.3); plate(YONGE, GY, 6.3, 'LE TEMPLE DE LA RENOMMEE DU HOCKEY', 0.172, 22);
}

/** Railing: short gates beside the portal, then along the pavement of Front Street and back to the house. */
const GATES = [-1, 1].map((s) => (s < 0 ? [...xz(CORNER, C - 3.85, 0.55), ...xz(CORNER, C - 2.24, 0.55)] : [...xz(CORNER, C + 2.24, 0.55), ...xz(CORNER, C + 3.85, 0.55)])), FENCE = [-15.6, 11.6, -15.4, 20.9, GATES[0]![0]!, GATES[0]![1]!];
function build(hi: boolean): Geo {
  const g = new Geo(); flank(g, FRONT, PF, hi, 3); flank(g, YONGE, PY, hi, 40); corner(g, hi); portal(g, hi); entablature(g, hi); gable(g, FRONT, GF, hi); gable(g, YONGE, GY, hi); attic(g, hi); house(g, hi); railing(g, FENCE, hi); if (hi) { for (const p of GATES) railing(g, p, hi); names(g); } return clean(g);
}

const OX = 290, OZ = 90, warm: V3 = [1, 0.8, 0.55], wash = (p: V3, i: number, range: number): PropLight => ({ pos: p, color: warm, intensity: i, range });
export const hockeyHall: LandmarkDef = {
  id: 'hockey-hall', name: 'Hockey Hall of Fame', blurb: 'The Bank of Montreal built its Toronto branch in 1885 to look like money. Since 1993 the Stanley Cup has lived here, under the stained-glass dome of the banking hall.',
  x: OX, z: OZ, yaw: 0, clear: [ringCircle(283.2, 90.3, 2.5, 8)], view: lookFrom(311, 114, 296, 94),
  build: () => ({ geo: build(true), far: build(false), lights: [wash([-1, 0.7, 12.4], 16, 11), wash([-6.4, 0.7, 12.6], 14, 10), wash([12.4, 0.5, 1.6], 14, 10), wash([12.4, 0.5, -5], 14, 10), wash(CORNER.p(C, 3.3, -0.1), 5, 4), wash(CORNER.p(C - 2.9, 0.6, 1.4), 9, 8), wash(CORNER.p(C + 2.9, 0.6, 1.4), 9, 8)],
    solid: [[-9.42, -9.98, -9.42, 10.1, 3.97, 10.1, ...xz(CORNER, C - 2.2, 0), ...xz(CORNER, C - 2.2, 0.8), ...xz(CORNER, C - 1.35, 0.8), ...xz(CORNER, C - 1.35, 1.26), ...xz(CORNER, C + 1.35, 1.26), ...xz(CORNER, C + 1.35, 0.8), ...xz(CORNER, C + 2.2, 0.8), ...xz(CORNER, C + 2.2, 0), 10.24, 5.02, 10.24, -9.98], [-20.15, -9.8, -20.15, -4.9, -18.14, 5.95, -15.95, 5.95, -15.95, 11.32, -13.57, 11.32, -13.57, 11.72, -11.93, 11.72, -11.93, 11.32, -9.42, 11.32, -9.42, -9.8],
      ...[FENCE.slice(0, 4), FENCE.slice(2), ...GATES].map((p) => railRing(p[0]!, p[1]!, p[2]!, p[3]!, 0.17))].map(worldRing(OX, OZ, 0)) }),
};
