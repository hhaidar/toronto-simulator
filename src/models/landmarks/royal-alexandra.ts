/**
 * Royal Alexandra Theatre, 260 King Street West: John M. Lyle's Beaux-Arts house of 1907. Channelled base with fanned voussoirs, a main floor of three huge windows
 * with balconies between Ionic pilasters, a parapet that half hides the steep roof; low wings, brick auditorium and fly tower behind. The marquee
 * carries its lit sign box as it has since the 1940s. The bar in the east wing stays a shop of the city (grounds.ts).
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { archivolt, clean, doors, Face, lookFrom, rect, reveal, sheet, shift, slab, sweep, text, window } from './kit.ts';
import { balusters, dentils, joints, oval, pilaster, spans, swag, voussoirs } from './classic.ts';
import { classic, garland } from './masonry.ts';
import { letters } from './letters.ts';
import { ROYAL } from './grounds.ts';
import { hall } from './halls.ts';
import { GL, L } from './mats.ts';
import { bill, block, GILT, INKS, lightbox, marquee, row, type Ink } from './playhouse.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -497, OZ = -196, R = (...r: number[]): number[] => shift(r, -OX, -OZ), F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const STONE = defineMaterial('lm.ra.stone', { color: [0.735, 0.68, 0.575], rough: 0.86, tex: 'limestone' }), CUT = defineMaterial('lm.ra.cut', { color: [0.735, 0.68, 0.575], rough: 0.86, tex: 'plaster' }), SMOOTH = defineMaterial('lm.ra.smooth', { color: [0.755, 0.7, 0.6], rough: 0.82, tex: 'plaster' }), JOINT = defineMaterial('lm.ra.joint', { color: [0.42, 0.375, 0.3], rough: 0.95 }), CARVED = defineMaterial('lm.ra.carved', { color: [0.31, 0.265, 0.2], rough: 0.9 });
const WOOD = defineMaterial('lm.ra.wood', { color: [0.2, 0.105, 0.06], rough: 0.4 }), SASH = defineMaterial('lm.ra.sash', { color: [0.2, 0.225, 0.185], rough: 0.5 }), SLATE = defineMaterial('lm.ra.slate', { color: [0.215, 0.225, 0.225], rough: 0.7, tex: 'concrete_wall' }), BRICK = defineMaterial('lm.ra.brick', { color: [0.5, 0.405, 0.305], rough: 0.9, tex: 'brick_buff' }), BLACK = defineMaterial('lm.ra.black', { color: [0.045, 0.043, 0.045], rough: 0.35 });
const S = classic({ stone: STONE, worn: SMOOTH, soot: CARVED, frame: SASH });

/** Middle: west and east end, front, where the auditorium begins; front of the wings. */
const W = -505.2, E = -488.8, Z = -169.6, ZB = -184.2, ZW = -173.1, HOUSE = [-509.1, -205.1, -509.1, ZB, -484.8, ZB, -484.8, -205.1], STAGE = [-512.2, -224.7, -512.2, -205.1, -481.7, -205.1, -481.7, -224.7], FLY = [-509.6, -219.5, -509.6, -205.4, -485.2, -205.4, -485.2, -219.5];
/** Axes of the three bays and of the four pilasters; top of the base, foot and head of the entablature, top of the parapet. */
const BAY = [3.2, 8.2, 13.2], POST = [0.7, 5.7, 10.7, 15.7], Y0 = 5.4, Y1 = 12.2, Y2 = 13.96, Y3 = 15.2;

function front(g: Geo, hi: boolean): void {
  const f = F(W, Z, E, Z), len = f.len, H = 3.35, gates = BAY.map((c): [number, number] => [c - 1.5, c + 1.5]), tall = BAY.map((c) => rect(c - 1.3, 5.75, c + 1.3, 10.25)), sides = [F(W, ZB, W, Z), F(E, Z, E, ZB)];
  g.use(CUT); sheet(g, f, [[0, 0.1], ...gates.flatMap(([a, b]) => [[a, 0.1], [a, H], [b, H], [b, 0.1]] as V2[]), [len, 0.1], [len, Y1], [0, Y1]], hi ? tall : []); for (const q of sides) { sheet(g, q, rect(0, 0.1, q.len, Y1)); if (hi) joints(g, q, [[0, q.len]], 0.7, 5.2, 0.5, JOINT); g.use(CUT); }
  for (const [a, b] of spans(len, gates)) { g.use(CARVED); slab(g, f, a, 0.1, b, 0.6, 0, 0.05, 'b'); } if (hi) { joints(g, f, spans(len, gates), 0.7, H, 0.5, JOINT); joints(g, f, [[0, len]], H, 5.2, 0.5, JOINT); }
  // three pairs of doors, bills between them
  gates.forEach(([a, b]) => { if (!hi) { g.use(GL.warm); sheet(g, f, rect(a, 0.1, b, H), [], -0.3); return; } g.use(STONE); reveal(g, f, rect(a, 0.1, b, H), 0, -0.42, true); g.use(M.granite); g.quad(f.p(a, 0.16, 0), f.p(b, 0.16, 0), f.p(b, 0.16, -0.5), f.p(a, 0.16, -0.5)); doors(g, f.sub(0, len, 0.17), a, b, H - 0.18, 4, { frame: WOOD, glass: hall('royalAlex'), pull: L.brass, d: -0.42, rail: 0.09, panel: 0.36, transom: 0.62 }); });
  // main floor: tall windows with balconies, frieze and cornice of their own
  tall.forEach((l, i) => {
    const c = BAY[i]!; if (!hi) { g.use(GL.dim); sheet(g, f, l, [], 0.03); g.use(SMOOTH); slab(g, f, c - 1.9, 11, c + 1.9, 11.25, 0, 0.42); slab(g, f, c - 1.85, 5.42, c + 1.85, 5.72, 0, 1); balusters(g, false, f, c - 1.75, c + 1.75, 5.72, 0.84, SMOOTH); return; }
    window(g, f, l, { glass: hall('royalAlex'), frame: SASH, depth: 0.4, t: 0.1, mullions: 3, transoms: [0.3, 0.52, 0.75], bar: 0.05 }, STONE); g.use(SMOOTH); for (const s of [-1, 1]) { slab(g, f, c + s * 1.45 - 0.15, 5.72, c + s * 1.45 + 0.15, 10.55, 0, 0.12, 'tb'); slab(g, f, c + s * 1.72 - 0.11, 10.15, c + s * 1.72 + 0.11, 11, 0, 0.3, 't'); slab(g, f, c + s * 1.72 - 0.09, 9.75, c + s * 1.72 + 0.09, 10.15, 0, 0.17, 't'); }
    slab(g, f, c - 1.3, 10.25, c + 1.3, 10.55, 0, 0.12, 'lr'); slab(g, f, c - 1.6, 10.55, c + 1.6, 11, 0, 0.06, 'tb'); slab(g, f, c - 1.95, 11, c + 1.95, 11.12, 0, 0.4); slab(g, f, c - 2.05, 11.12, c + 2.05, 11.26, 0, 0.5); swag(g, f, c - 1.32, c + 1.32, 10.88, 0.17, 0.1, 0.06, 15); oval(g, f, c, 11.7, 0.62, 0.76, 0.02); for (const s of [-1, 1]) swag(g, f, c + s * 0.42, c + s * 1.45, 11.86, 0.2, 0.11, 0.02, 7);
    // balcony on brackets
    slab(g, f, c - 1.85, 5.46, c + 1.85, 5.72, 0, 1.05); slab(g, f, c - 1.78, 5.36, c + 1.78, 5.46, 0, 0.95, 't'); for (const s of [-1, 1]) { slab(g, f, c + s * 1.35 - 0.13, 4.7, c + s * 1.35 + 0.13, 5.36, 0, 0.32, 't'); slab(g, f, c + s * 1.35 - 0.13, 5.02, c + s * 1.35 + 0.13, 5.36, 0.32, 0.8, 't'); slab(g, f, c + s * 1.72 - 0.13, 5.72, c + s * 1.72 + 0.13, 6.68, 0.74, 1.02, 'b'); }
    balusters(g, hi, f, c - 1.59, c + 1.59, 5.72, 0.88, SMOOTH); for (const s of [0, 1]) { const x = c + (s ? 1.72 : -1.72), a = f.p(x, 0, s ? 0.74 : 0), b = f.p(x, 0, s ? 0 : 0.74); balusters(g, hi, Face.from(a[0], a[2], b[0], b[2], 0), 0, 0.74, 5.72, 0, SMOOTH); }
  });
  g.use(SMOOTH); slab(g, f, 0, 5.18, len, Y0, 0, 0.1, 'lr'); for (const u of POST) { g.use(SMOOTH); pilaster(g, f, u, Y0, Y1, 0.98, 0.24, hi); if (hi) { g.use(JOINT); for (const k of [-0.3, -0.15, 0, 0.15, 0.3]) g.quad(f.p(u + k - 0.022, 6.05, 0.246), f.p(u + k + 0.022, 6.05, 0.246), f.p(u + k + 0.022, 11.5, 0.246), f.p(u + k - 0.022, 11.5, 0.246)); } }
  // entablature all round, parapet with pedestals over the pilasters
  const top = R(W, ZB, W, Z, E, Z, E, ZB), e = 0.26, ef = F(W - e, Z + e, E + e, Z + e); g.use(SMOOTH);
  sweep(g, top, false, hi ? [[0.006, Y1], [e, Y1 + 0.01], [e, 12.5], [0.32, 12.55], [0.32, 12.64], [e, 12.66], [e, 13.22], [0.36, 13.26], [0.36, 13.44], [0.72, 13.52], [0.72, 13.68], [0.86, 13.82], [0.86, 13.92], [0.006, Y2]] : [[0.006, Y1], [e, 12.5], [e, 13.25], [0.8, 13.6], [0.86, 13.92], [0.006, Y2]], 0, false); sweep(g, top, false, [[0.05, Y2 - 0.01], [0.05, 15], [0.14, 15.04], [0.14, 15.16], [-0.42, Y3], [-0.42, Y2 - 0.1]], 0, false);
  if (hi) { dentils(g, ef, 0.05, ef.len - 0.05, 13.28, 0.15, 0.24, 0.36); letters(g, ef, 'roman', 'ROYAL ALEXANDRA', ef.len / 2, 12.73, 0.42, { center: true, face: CARVED, d: 0.012, tol: 0.02, track: 0.24 }); }
  for (const u of POST) { g.use(SMOOTH); slab(g, f, u - 0.55, Y2 - 0.02, u + 0.55, 15.3, 0, 0.2, 'b'); const p = f.p(u, 0, -0.12); S.finial(g, p[0], 15.28, p[2], 1.35, 0.62, hi); }
  if (hi) { for (const c of [BAY[0]!, BAY[2]!]) { g.use(SMOOTH); slab(g, f, c - 1.65, 14.12, c + 1.65, 14.92, 0.05, 0.1); swag(g, f, c - 1.35, c + 1.35, 14.72, 0.26, 0.14, 0.1, 13); } g.use(SMOOTH); slab(g, f, 7, Y2, 9.4, 15.75, 0, 0.16, 'b'); archivolt(g, f, 8.2, 15.72, 0.85, 0.24, 0.16, 8, 15.72, true); oval(g, f, 8.2, 15.05, 1.2, 1.5, 0.16, 22); S.anthemion(g, f, 8.2, 15.98, 0.42, 0.18, SMOOTH); for (const s of [-1, 1]) garland(g, f, 8.2 + s * 0.9, 14.15, 15.3, 0.34, 0.16); }
  // steep roof behind the parapet
  const r0 = R(W + 0.75, ZB, W + 0.75, Z - 0.75, E - 0.75, Z - 0.75, E - 0.75, ZB); g.use(SLATE); g.cap(R(W, ZB, W, Z, E, Z, E, ZB), Y2 - 0.02); sweep(g, r0, false, [[0, Y2 - 0.04], [-1.25, 18.5], [-1.45, 18.56]], 0, false); g.cap(R(W + 2.2, ZB, W + 2.2, Z - 2.2, E - 2.2, Z - 2.2, E - 2.2, ZB), 18.54); g.use(M.copper); sweep(g, r0, false, [[-1.2, 18.42], [-1.13, 18.5], [-1.17, 18.62], [-1.5, 18.64]], 0, false);
  if (hi) { const rf = F(W + 1.95, Z - 1.95, E - 1.95, Z - 1.95); for (let u = 0.25; u < rf.len; u += 0.5) { slab(g, rf, u - 0.02, 18.6, u + 0.02, 19.05, 0, 0.03, 'b'); g.quad(rf.p(u - 0.12, 18.78, 0.015), rf.p(u, 18.68, 0.015), rf.p(u + 0.12, 18.78, 0.015), rf.p(u, 18.92, 0.015)); } }
}

/** Marquee over the doors with the sign box on top. */
function sign(g: Geo, hi: boolean): void {
  const f = F(W, Z, E, Z), y = 3.5, a = 0.15, b = 16.25; marquee(g, hi, f, a, b, y, 0.72, 3.45, { box: BLACK, rods: [], d0: 0.02 }); lightbox(g, f, 1.6, 14.8, y + 0.72, 5.34, 1.45, 3.3, 3); if (!hi) return;
  const e = (t: string, u: number, v: number, h: number, sx = 0.86) => text(g, f, t, u, v, h, { center: true, face: INKS.ink, d: 3.32, weight: 0.15, sx }); e('THE IMPORTANCE OF', 8.2, 4.88, 0.24); e('BEING EARNEST', 8.2, 4.42, 0.33); e('EVENINGS AT 8', 3.8, 4.84, 0.23); e('WED SAT SUN AT 2', 3.8, 4.47, 0.23); e('A COMEDY BY', 12.6, 4.84, 0.23); e('OSCAR WILDE', 12.6, 4.47, 0.23);
  letters(g, f, 'roman', 'ROYAL ALEXANDRA THEATRE', 8.2, y + 0.195, 0.33, { center: true, face: GILT, d: 3.462, tol: 0.02, track: 0.3 }); for (const s of [0, 1]) { const p = f.p(s ? b : a, 0, s ? 3.45 : 0), q = f.p(s ? b : a, 0, s ? 0 : 3.45); letters(g, Face.from(p[0], p[2], q[0], q[2], 0), 'roman', 'ROYAL ALEX', 1.72, y + 0.21, 0.3, { center: true, face: GILT, d: 0.012, tol: 0.03, track: 0.12 }); }
}

/** Low wing with one bay; `shop` leaves the ground floor to the city. */
function wing(g: Geo, hi: boolean, x0: number, x1: number, shop: boolean): void {
  const f = F(x0, ZW, x1, ZW), out = x0 < OX ? F(x0, ZB, x0, ZW) : F(x1, ZW, x1, ZB), y0 = shop ? ROYAL.up - 0.02 : 0.1, c = f.len / 2, win = rect(c - 0.85, 5.6, c + 0.85, 7.7), gate: V2[] = rect(c - 1.05, 0.1, c + 1.05, 3.2), top = R(x0, ZB, x0, ZW, x1, ZW, x1, ZB);
  g.use(CUT); sheet(g, f, shop ? rect(0, y0, f.len, 8.9) : [[0, 0.1], [c - 1.05, 0.1], [c - 1.05, 3.2], [c + 1.05, 3.2], [c + 1.05, 0.1], [f.len, 0.1], [f.len, 8.9], [0, 8.9]], hi ? [win] : []); sheet(g, out, rect(0, y0, out.len, 8.9)); if (hi) { joints(g, out, [[0, out.len]], shop ? 4.7 : 0.7, 5.2, 0.5, JOINT); if (shop) { g.use(SMOOTH); slab(g, f, 0, ROYAL.up - 0.02, f.len, ROYAL.up + 0.2, 0, 0.12); } }
  if (hi) window(g, f, win, { glass: GL.warm, frame: SASH, depth: 0.32, t: 0.08, mullions: 1, transoms: [0.5], bar: 0.05 }, STONE); else { g.use(GL.dim); sheet(g, f, win, [], 0.03); }
  if (!shop) { if (hi) { joints(g, f, [[0, c - 1.05], [c + 1.05, f.len]], 0.7, 5.2, 0.5, JOINT); voussoirs(g, f, c, 1.05, 3.2, 4.2, 7, JOINT); g.use(STONE); reveal(g, f, gate, 0, -0.3, true); doors(g, f.sub(0, f.len, 0.12), c - 1.05, c + 1.05, 3.08, 2, { frame: WOOD, glass: GL.warm, pull: L.brass, d: -0.3, rail: 0.1, panel: 0.9, transom: 0.55 }); } else { g.use(GL.warm); sheet(g, f, gate, [], 0.03); } }
  g.use(SMOOTH); slab(g, f, 0, 5.18, f.len, Y0, 0, 0.09, 'lr'); if (hi) { for (const s of [-1, 1]) slab(g, f, c + s * 0.97 - 0.12, 5.45, c + s * 0.97 + 0.12, 7.92, 0, 0.08, 'b'); slab(g, f, c - 0.85, 7.7, c + 0.85, 7.92, 0, 0.08, 'lr'); slab(g, f, c - 1.2, 8.0, c + 1.2, 8.16, 0, 0.26); slab(g, f, c - 1.15, 5.42, c + 1.15, 5.6, 0, 0.16); }
  sweep(g, top, false, hi ? [[0.006, 8.4], [0.1, 8.44], [0.1, 8.56], [0.34, 8.66], [0.34, 8.8], [0.42, 8.88], [0.05, 8.92], [0.05, 9.0], [0.05, 9.7], [0.12, 9.74], [0.12, 9.84], [-0.3, 9.86], [-0.3, 8.6]] : [[0.006, 8.4], [0.4, 8.8], [0.05, 8.92], [0.12, 9.84], [-0.3, 9.86], [-0.3, 8.6]], 0, false); g.use(M.concreteDark); g.cap(top, 8.7);
}

function build(hi: boolean): Geo {
  const g = new Geo(), wall = { wall: BRICK, seam: JOINT, line: 0, cope: SMOOTH }; front(g, hi); sign(g, hi); wing(g, hi, -509.1, W, false); wing(g, hi, E, -484.8, true);
  // auditorium, stage house and fly tower in plain brick; Pearl Street has the stage door and the scene dock
  block(g, hi, R(...HOUSE), 0.1, 18.8, wall, { skip: [3], piers: 4.2 }); block(g, hi, R(...STAGE), 0.1, 18.8, wall, { seed: 5, piers: 4.4, open: { 3: [...row(3, 1.1, 5.2, 1.7, 0.6, 7), ...row(3, 1.1, 9, 1.7, 0.6, 7), ...row(3, 1.1, 12.8, 1.7, 0.6, 7), ...row(3, 1.1, 5.2, 1.7, 23.5, 30), ...row(3, 1.1, 9, 1.7, 23.5, 30), ...row(3, 1.1, 12.8, 1.7, 23.5, 30)] } }); block(g, hi, R(...FLY), 17, 26.4, wall, { seed: 6, piers: 4.9 });
  const pearl = F(-481.7, -224.7, -512.2, -224.7), side = F(-484.8, ZB, -484.8, -205.1); g.use(L.panelGrey); slab(g, pearl, 13.4, 0.15, 17.2, 5.6, 0, 0.09, 'b'); if (!hi) return clean(g);
  g.use(JOINT); for (let v = 0.75; v < 5.5; v += 0.6) g.quad(pearl.p(13.4, v, 0.096), pearl.p(17.2, v, 0.096), pearl.p(17.2, v + 0.03, 0.096), pearl.p(13.4, v + 0.03, 0.096)); g.use(SMOOTH); slab(g, pearl, 13.1, 5.6, 17.5, 5.9, 0, 0.14);
  for (const [q, u] of [[pearl, 4.2], [pearl, 26], [side, 7], [side, 15]] as [Face, number][]) { g.use(INKS.ink); slab(g, q, u - 0.95, 0.12, u + 0.95, 2.35, 0, 0.05, 'b'); g.use(M.steel); for (const s of [-0.12, 0.12]) slab(g, q, u + s - 0.05, 1.05, u + s + 0.05, 1.12, 0.05, 0.12, ''); g.use(L.stoneDark); slab(g, q, u - 1.1, 2.35, u + 1.1, 2.55, 0, 0.1); g.use(L.letterWhite); slab(g, q, u - 0.14, 2.75, u + 0.14, 2.95, 0, 0.18); }
  g.use(BLACK); slab(g, pearl, 3, 3.1, 5.4, 3.5, 0, 0.12); text(g, pearl, 'STAGE DOOR', 4.2, 3.21, 0.2, { center: true, d: 0.128, face: GILT, weight: 0.15 });
  const f = F(W, Z, E, Z), bills: [number, Ink, Ink, string[]][] = [[5.7, 'red', 'ochre', ['TWELFTH', 'NIGHT']], [10.7, 'sea', 'paper', ['UNCLE', 'VANYA']]]; for (const [u, a, b, t] of bills) bill(g, f, u - 0.6, 0.95, a, b, t, 1.2, 1.8, WOOD);
  return clean(g);
}

export const royalAlexandra: LandmarkDef = {
  id: 'royal-alexandra', name: 'Royal Alexandra Theatre', blurb: 'The oldest theatre in North America that has been in use without a break: 1907, steel frame, ice under the floor to cool the summer audience. Ed Mirvish saved it from the wreckers in 1963.', x: OX, z: OZ, yaw: 0,
  clear: [[-499, -213, -499, -209, -495, -209, -495, -213], [-499, -179, -499, -174, -495, -174, -495, -179], [-508.5, -180, -508.5, -177, -506, -177, -506, -180], [-498, -168, -498, -166, -496, -166, -496, -168]], view: lookFrom(-490, -152, -497, -170),
  build() {
    const f = F(W, Z, E, Z), lights: PropLight[] = BAY.map((u) => ({ pos: f.p(u, 3.45, 1.7), color: [1, 0.8, 0.55], intensity: 26, range: 10, dir: [0, -1, 0], cone: 1.45 })); for (const u of [0.7, 5.7, 10.7, 15.7]) lights.push({ pos: f.p(u, 5.42, 1.35), color: [1, 0.86, 0.66], intensity: 120, range: 14, dir: [0, 0.985, 0.17 * -f.nz], cone: 0.75 });
    lights.push({ pos: F(-509.1, ZW, W, ZW).p(1.95, 4.6, 1.1), color: [1, 0.82, 0.58], intensity: 12, range: 7, dir: [0, -0.9, -0.4], cone: 1.2 }, { pos: F(-481.7, -224.7, -512.2, -224.7).p(4.2, 3, 0.9), color: [1, 0.82, 0.6], intensity: 12, range: 8, dir: [0, -1, 0], cone: 1.4 });
    return { geo: build(true), far: build(false), lights, solid: [[W, ZB, W, Z, E, Z, E, ZB], [-509.1, ZB, -509.1, ZW, W, ZW, W, ZB], HOUSE, STAGE] };
  },
};
