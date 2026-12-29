/**
 * What stands at the foot of the CN Tower, in world coordinates: the entrance hall under one long white eave that ends in a free tip before the south leg,
 * the red glass screen with the name, the doors in their lean-to, the glazed gallery in the notch towards the stadium, the ring of plant rooms on the
 * north side and the white pavilion on the square. Places follow the City's survey where it knows them and two photographs measured against the legs elsewhere.
 */
import { Geo, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { drop, field, run } from './facet.ts';
import { hall as pane } from './halls.ts';
import { Face, beam, ccw, doors, lerp, rail, rect, ringOffset, ringRect, slab, sweep, text, textWidth, window } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { Emit, GL, L, M } from './mats.ts';
import type { PropLight } from './types.ts';

/** Red glass is nearly black until the sun or the lamps behind it catch it; bars and the columns behind it are brighter. */
const REDGLASS = defineMaterial('lm.cn.redglass', { color: [0.26, 0.016, 0.004], rough: 0.06, coat: 1, emissive: [1, 0.06, 0.015], emit: 0.42, channel: Emit.Interior, noSnow: true }), REDBAR = defineMaterial('lm.cn.redbar', { color: [0.62, 0.075, 0.014], rough: 0.35, emissive: [1, 0.09, 0.03], emit: 0.16, channel: Emit.Interior });
const REDPOST = defineMaterial('lm.cn.redpost', { color: [0.46, 0.05, 0.008], rough: 0.1, coat: 1, emissive: [1, 0.09, 0.03], emit: 1, channel: Emit.Interior, noSnow: true }), REDSHADE = defineMaterial('lm.cn.redshade', { color: [0.56, 0.31, 0.27], rough: 0.7 }), HALLWALL = defineMaterial('lm.cn.hallwall', { color: [0.82, 0.8, 0.77], rough: 0.6 });
const TEAL = defineMaterial('lm.cn.teal', { color: [0.42, 0.62, 0.6], rough: 0.5 }), SIGN = defineMaterial('lm.cn.sign', { color: [0.66, 0.035, 0.04], rough: 0.4, coat: 0.4, emissive: [1, 0.06, 0.05], emit: 0.5, channel: Emit.Night });
const PALE = defineMaterial('lm.cn.pale', { color: [0.6, 0.61, 0.62], rough: 0.5, metal: 0.1 }), SEAM = defineMaterial('lm.cn.base.seam', { color: [0.36, 0.37, 0.38], rough: 0.7 }), LEANTO = defineMaterial('lm.cn.leanto', { color: [0.5, 0.52, 0.54], rough: 0.42, metal: 0.35 }), DOORGREY = defineMaterial('lm.cn.doorgrey', { color: [0.4, 0.41, 0.42], rough: 0.45, metal: 0.4 });
/** Under the eave; roof membrane. */
const SOFFIT = defineMaterial('lm.cn.soffit', { color: [0.46, 0.46, 0.45], rough: 0.8, noSnow: true }), ROOF = defineMaterial('lm.cn.roof', { color: [0.7, 0.7, 0.69], rough: 0.8 });
/** Big coloured panels behind the glass of the gallery. */
const HUES = Object.fromEntries(([['sky', [0.5, 0.64, 0.76]], ['sun', [0.8, 0.7, 0.12]], ['wine', [0.42, 0.045, 0.07]], ['sea', [0.09, 0.55, 0.63]], ['ink', [0.055, 0.09, 0.2]], ['milk', [0.66, 0.7, 0.74]]] as const).map(([n, color]) => [n, defineMaterial(`lm.cn.hue.${n}`, { color: [...color], rough: 0.08, coat: 1, noSnow: true, emissive: [...color], emit: 0.35, channel: Emit.Interior })])) as Record<'sky' | 'sun' | 'wine' | 'sea' | 'ink' | 'milk', number>;
const CONCRETE = defineMaterial('lm.cn.base.concrete', { color: [0.66, 0.62, 0.56], rough: 0.92, tex: 'concrete_wall' });

// ---------------------------------------------------------------- the eave: one straight line of 68 m

const TIP: V2 = [-631.4, 339.8];
/** A point `s` metres from the tip along the eave and `back` metres behind it, towards the tower. */
const along = (s: number, back = 0): V2 => [TIP[0] - 0.6868 * s + 0.7268 * back, TIP[1] - 0.7268 * s - 0.6868 * back];
/** The underside climbs a little towards the tracks. */
const under = (x: number, z: number): number => 10.4 + 0.0155 * ((TIP[0] - x) * 0.6868 + (TIP[1] - z) * 0.7268), TOP = 12.95;
const flat = (...p: V2[]): number[] => p.flat();
const ROOFLINE = ccw(flat(along(68), along(0), along(0, 0.7), [-622.6, 324], [-626, 311.5], [-630.4, 300.5], [-630.4, 288.2], [-676.9, 288.9]));
/** Tall hall below it, with the wall that carries the lean-to; the block of lobbies in front of it; the doors. */
const HALL = ccw(flat(along(66.5, 0.6), [-663.8, 304.7], [-655, 304.7], [-655, 311], along(15.2, 1.55), [-634.6, 319.2], [-632.9, 312.3], [-632.5, 290.6]));
const LOBBY = ccw([-680.3, 291.4, -680.2, 297.9, -675.2, 306.1, -669.1, 302.5, -667.1, 305.6, -661.4, 305.6, -661.4, 303.4, -670, 291.6]);
const DOORS = Face.from(-661.4, 310.9, -655, 310.9), LEAN = (z: number) => 5.62 - 0.2917 * (z - 304.7);
/** The screen, its columns (shares of its length) and the glass below it. */
const S0 = along(34.75), S1 = along(13.65), SCREEN = Face.from(S0[0], S0[1], S1[0], S1[1]), G0 = along(34.1, 1.5), G1 = along(15.2, 1.5), SHOP = Face.from(G0[0], G0[1], G1[0], G1[1]), POSTS = [0.028, 0.44, 0.6, 0.9, 0.972], FOOT = 2.95;
const COLUMNS: V2[] = [[-635.6, 330.3], [-633.2, 330.6], [-630.9, 331], [-630.5, 334.1]], GUTTER: V2 = [-661.9, 311.3];
/** Gallery between the west and south legs, from the survey: foot of the glass, foot of the coping. */
const GALLERY: V2[] = [[-625.2, 324.9], [-627.8, 329.7], [-618.6, 345.1], [-613.1, 345]], COPING: V2[] = [[-624.1, 325.5], [-626.4, 329.6], [-617.9, 343.8], [-613.1, 343.8]];
/** Plant and lobbies wrapping the north side of the shaft, from the map. */
const EAST = ccw([-632, 289.1, -632, 304.4, -623.61, 300.1, -619.12, 298.54, -613.64, 297.44, -608.12, 297.59, -604.01, 298.23, -599.78, 299.46, -594.52, 301.96, -589.48, 305.81, -585.24, 310.93, -585.64, 313.21, -580.38, 315.43, -574.64, 314.43, -570.7, 310.22, -569.69, 306.27, -570.76, 301.66, -569.23, 300.49, -561.82, 300.76, -555.32, 289.68]);
const PAVILION = ccw([-654.84, 334, -653.34, 335.57, -648.05, 341.9, -646.09, 343.05, -644.79, 341.73, -638.61, 335.71, -637.96, 334.96, -646.77, 326.12]);

const cap = (g: Geo, ring: number[], y: number | ((x: number, z: number) => number)) => { const p: V3[] = []; for (let i = 0; i < ring.length; i += 2) p.push([ring[i]!, typeof y === 'number' ? y : y(ring[i]!, ring[i + 1]!), ring[i + 1]!]); return p; };

function eave(g: Geo, hi: boolean): void {
  const pts = cap(g, ROOFLINE, under), n = pts.length, lip = ringOffset(ROOFLINE, 0.42), inn = ringOffset(ROOFLINE, -0.35), P = (r: number[], i: number, y: number): V3 => [r[(i % n) * 2]!, y, r[(i % n) * 2 + 1]!];
  g.use(SOFFIT); field(g, pts, [], true); g.use(ROOF); field(g, cap(g, inn, TOP - 0.08), [], false);
  for (let i = 0; i < n; i++) {
    const a = pts[i]!, b = pts[(i + 1) % n]!, c = P(lip, i, TOP - 0.2), d = P(lip, i + 1, TOP - 0.2), c1 = P(lip, i, TOP), d1 = P(lip, i + 1, TOP), e = P(inn, i, TOP), f = P(inn, i + 1, TOP), len = v3.len(v3.sub(b, a));
    g.use(L.panelWhite); g.quad(a, b, d, c); g.quad(c, d, d1, c1); g.quad(c1, d1, f, e); if (hi) g.quad(e, f, P(inn, i + 1, TOP - 0.1), P(inn, i, TOP - 0.1));
    if (!hi || len < 3 || i > 2 && a[2] < 318) continue;
    g.use(SEAM); const m = Math.round(len / 1.76), q = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))), o = (p: V3): V3 => v3.add(p, v3.scale(q, 0.006)); // joints between the panels
    for (let k = 1; k < m; k++) { const t = k / m, w = 0.014 / len; g.quad(o(v3.lerp(a, b, t - w)), o(v3.lerp(a, b, t + w)), o(v3.lerp(c, d, t + w)), o(v3.lerp(c, d, t - w))); }
  }
  if (!hi) return;
  // girders in sight under the free end, pipes along them
  g.use(L.steelWhite); for (const [s0, b0, x, z] of [[4, 0.9, -625.8, 325.8], [9.5, 0.9, -630.4, 323], [14.6, 1.2, -634.8, 320.4]] as const) { const a = along(s0, b0); beam(g, [a[0], under(...a) - 0.16, a[1]], [x, under(x, z) - 0.16, z], 0.2, 0.3); }
  const a = along(1.5, 1.6), b = along(14, 1.6); g.tube([[a[0], under(...a) - 0.42, a[1]], [b[0], under(...b) - 0.42, b[1]]], 0.09, 6); beam(g, [a[0], under(...a) - 0.16, a[1]], [b[0], under(...b) - 0.16, b[1]], 0.16, 0.3);
}

/** Wall below the slanting underside, with joints of metal panels. */
function clad(g: Geo, f: Face, y0: number, mat: number, hi: boolean, w = 1.8, h = 1.5): void {
  const top = (u: number) => { const p = f.p(u, 0); return under(p[0], p[2]) + 0.02; }; g.use(mat); g.quad(f.p(0, y0), f.p(f.len, y0), f.p(f.len, top(f.len)), f.p(0, top(0)));
  if (!hi) return; g.use(SEAM); const n = Math.max(1, Math.round(f.len / w)); for (let i = 1; i < n; i++) { const u = (f.len * i) / n; g.quad(f.p(u - 0.012, y0, 0.006), f.p(u + 0.012, y0, 0.006), f.p(u + 0.012, top(u), 0.006), f.p(u - 0.012, top(u), 0.006)); }
  for (let y = y0 + h, k = 1; y < Math.min(top(0), top(f.len)) - 0.3; y += h, k++) { const t = k % 3 === 1 ? 0.05 : 0.012; g.quad(f.p(0, y - t, 0.008), f.p(f.len, y - t, 0.008), f.p(f.len, y + t, 0.008), f.p(0, y + t, 0.008)); }
}

/** Two languages with an upright stroke between them; `acute` = number of the letter of the second word that carries an accent. */
function pair(g: Geo, f: Face, a: string, b: string, u: number, v: number, h: number, mat: number, acute = -1): void {
  const o = { depth: 0.012, face: mat, side: mat }, wa = lettersWidth('sans', a, h), wb = lettersWidth('sans', b, h), gap = h * 0.55, u0 = u - (wa + wb + gap * 2) / 2, ub = u0 + wa + gap * 2; letters(g, f, 'sans', a, u0, v, h, o); letters(g, f, 'sans', b, ub, v, h, o); g.use(mat); slab(g, f, u0 + wa + gap - h * 0.05, v - h * 0.15, u0 + wa + gap + h * 0.05, v + h * 1.05, 0, 0.012);
  if (acute >= 0) { const c = ub + (lettersWidth('sans', b.slice(0, acute), h) + lettersWidth('sans', b.slice(0, acute + 1), h)) / 2; g.quad(f.p(c - h * 0.09, v + h * 0.82, 0.012), f.p(c + h * 0.03, v + h * 0.82, 0.012), f.p(c + h * 0.2, v + h * 1.05, 0.012), f.p(c + h * 0.04, v + h * 1.05, 0.012)); }
}

function entrance(g: Geo, hi: boolean): void {
  // the tall hall: metal towards the lean-to and behind the screen, glass above the roofs of the lobbies
  for (const f of Face.ring(HALL)) {
    const a = f.p(0, 0), b = f.p(f.len, 0), glazed = a[0] < -650 && b[2] < 305 && b[0] < -654 && a[2] > 290.9 && (b[2] > 300 || a[2] > 304);
    if (glazed) {
      const y0 = 5.4, top = Math.min(under(a[0], a[2]), under(b[0], b[2])) - 0.35; clad(g, f, y0, PALE, false); const n = Math.round(f.len / 2.9);
      for (let i = 0; i < n; i++) { const q = f.sub((f.len * i) / n, (f.len * (i + 1)) / n, 0, 0.02); if (hi) window(g, q, rect(0.1, y0 + 0.75, q.len - 0.1, top), { glass: GL.cool, frame: L.frameWhite, depth: 0, mullions: 0, transoms: [0.52], bar: 0.09 }, PALE); else { g.use(GL.cool); g.quad(q.p(0.12, y0 + 0.75), q.p(q.len - 0.12, y0 + 0.75), q.p(q.len - 0.12, top), q.p(0.12, top)); } }
      if (hi) { g.use(L.frameWhite); beam(g, f.p(0.4, y0 + 0.8, 0.09), f.p(f.len / n - 0.2, top, 0.09), 0.09, 0.12, [0, 1, 0], false); }
    } else clad(g, f, 0, a[2] > 310 && b[0] < -634 && a[0] < -640 ? REDSHADE : a[2] > 303 || b[0] < -654 ? HALLWALL : L.panelGrey, hi && a[2] > 303);
  }
  if (hi) { g.use(L.panelWhite); g.cylinder([-655.05, 0.1, 311.05], [-655.05, under(-655, 311), 311.05], 0.27, 0.27, 16, false); }
  // lobbies towards the stadium: a flat roof behind a low parapet, bands of windows
  g.use(L.panelGrey); g.extrude(LOBBY, 0, 5.8, { top: false }); g.use(L.panelWhite); sweep(g, LOBBY, true, [[0, 5.3], [0.12, 5.34], [0.12, 6.15], [-0.25, 6.15], [-0.25, 5.75]]); g.use(ROOF); field(g, cap(g, ringOffset(LOBBY, -0.2), 5.8));
  for (const f of Face.ring(LOBBY)) { const c = f.p(f.len / 2, 0); if (f.len < 2.5 || c[2] < 292.5 || c[0] > -663.5) continue; const n = Math.round(f.len / 2.7); for (let i = 0; i < n; i++) { const q = f.sub((f.len * i) / n, (f.len * (i + 1)) / n, 0, 0.01); if (hi) window(g, q, rect(0.15, 0.55, q.len - 0.15, 4.7), { glass: GL.dim, frame: L.alu, depth: 0, mullions: 1, transoms: [0.62], bar: 0.06 }, L.panelGrey); else { g.use(GL.dim); g.quad(q.p(0.2, 0.6), q.p(q.len - 0.2, 0.6), q.p(q.len - 0.2, 4.6), q.p(0.2, 4.6)); } } }
  // lean-to over the doors: standing seams falling to a gutter on a round post
  const X0 = -662.3, X1 = -655.02, ZT = 304.72, ZE = 311.9, XE = -654.2, R: V3[] = [[X0, LEAN(ZT), ZT], [X0, LEAN(ZE), ZE], [XE, LEAN(ZE), ZE], [X1, LEAN(311), 311], [X1, LEAN(ZT), ZT]], lo = (p: V3): V3 => [p[0], p[1] - 0.16, p[2]];
  g.use(LEANTO); field(g, R); g.use(SOFFIT); field(g, R.map(lo), [], true); g.use(L.alu); g.quad(lo(R[1]!), lo(R[2]!), R[2]!, R[1]!); g.quad(lo(R[0]!), lo(R[1]!), R[1]!, R[0]!); g.quad(lo(R[2]!), lo(R[3]!), R[3]!, R[2]!);
  if (hi) { g.use(LEANTO); for (let x = X0 + 0.03; x < X1; x += 0.52) beam(g, [x, LEAN(ZT) + 0.03, ZT], [x, LEAN(ZE) + 0.03, ZE], 0.03, 0.07, [0, 1, 0], true); for (let i = 0; i < 5; i++) g.box(X0 + 1.2 + i * 1.42, LEAN(310.2) + 0.12, 310.2, 0.12, 0.16, 0.3); g.use(L.alu); g.tube([[X0 - 0.1, LEAN(ZE) - 0.05, ZE + 0.08], [XE, LEAN(ZE) - 0.05, ZE + 0.08]], 0.08, 8); g.use(M.lampWarm); for (let i = 0; i < 6; i++) g.box(X0 + 0.9 + i * 1.25, LEAN(ZE) - 0.24, ZE - 0.1, 0.16, 0.12, 0.16); }
  g.use(L.panelGrey); g.cylinder([GUTTER[0], 0, GUTTER[1]], [GUTTER[0], LEAN(GUTTER[1]) - 0.1, GUTTER[1]], 0.2, 0.2, hi ? 14 : 5, false);
  { const w = Face.from(-661.4, 305.6, -661.4, 310.9), zt = (u: number) => LEAN(305.6 + u) - 0.1; g.use(DOORGREY); g.quad(w.p(0, 0), w.p(w.len, 0), w.p(w.len, zt(w.len)), w.p(0, zt(0))); const h = zt(w.len); g.quad(DOORS.p(0, 2.2), DOORS.p(DOORS.len, 2.2), DOORS.p(DOORS.len, h), DOORS.p(0, h));
    const d = DOORS.sub(0.1, DOORS.len - 0.1, 0.12, 0.08); if (hi) { doors(g, d, 0, d.len, 2.1, 8, { frame: DOORGREY, glass: pane('towerDoors'), pull: M.steel }); g.use(DOORGREY); slab(g, DOORS, 0, 0, 0.1, 2.3, 0, 0.14); slab(g, DOORS, DOORS.len - 0.1, 0, DOORS.len, 2.3, 0, 0.14); g.use(M.granite); slab(g, DOORS, 0, 0, DOORS.len, 0.13, 0, 0.3); } else { g.use(pane('towerDoors')); g.quad(d.p(0, 0), d.p(d.len, 0), d.p(d.len, 2.1), d.p(0, 2.1)); }
    const m = DOORS.len / 2; g.use(L.letterWhite); slab(g, DOORS, 0, 2.24, m, 2.7, 0, 0.16); g.use(SIGN); slab(g, DOORS, m, 2.24, DOORS.len, 2.7, 0, 0.18);
    if (hi) { pair(g, DOORS.sub(0, m, 0, 0.16), 'Exit', 'Sortie', m / 2, 2.38, 0.19, SIGN); pair(g, DOORS.sub(m, DOORS.len, 0, 0.18), 'Entrance', 'Entree', m / 2, 2.38, 0.2, L.letterWhite, 4); } }
}

function screen(g: Geo, hi: boolean): void {
  const f = SCREEN, w = f.len, top = (u: number) => { const p = f.p(u, 0); return under(p[0], p[2]) - 0.02; }, y = (u: number, k: number) => lerp(FOOT, top(u), k), Q = (u0: number, u1: number, k0: number, k1: number, d: number, t = 0) => g.quad(f.p(u0, y(u0, k0) - t, d), f.p(u1, y(u1, k0) - t, d), f.p(u1, y(u1, k1) + t, d), f.p(u0, y(u0, k1) + t, d));
  g.use(REDGLASS); Q(0, w, 0, 1, 0); g.quad(f.p(0, FOOT, -0.2), f.p(0, FOOT), f.p(0, top(0)), f.p(0, top(0), -0.2)); g.quad(f.p(w, FOOT), f.p(w, FOOT, -0.2), f.p(w, top(w), -0.2), f.p(w, top(w))); g.quad(f.p(w, FOOT, -0.2), f.p(0, FOOT, -0.2), f.p(0, top(0), -0.2), f.p(w, top(w), -0.2)); g.quad(f.p(0, FOOT, -0.2), f.p(w, FOOT, -0.2), f.p(w, FOOT), f.p(0, FOOT));
  g.use(REDPOST); for (const s of POSTS) Q(w * s - 0.22, w * s + 0.22, 0, 1, 0.006);
  g.use(TEAL); for (const s of POSTS) { const p = f.p(w * s, 0, -0.55); g.cylinder([p[0], 0.05, p[2]], [p[0], FOOT + 0.3, p[2]], 0.23, 0.23, hi ? 14 : 5, false); }
  // glass of the shop below, set back, and the ceiling over the walk along it
  g.use(pane('towerShop')); g.quad(SHOP.p(0, 0.1), SHOP.p(SHOP.len, 0.1), SHOP.p(SHOP.len, 3.1), SHOP.p(0, 3.1)); g.use(SOFFIT); const c = [f.p(0, 3.1, -0.2), f.p(w, 3.1, -0.2), SHOP.p(SHOP.len + 0.4, 3.1, -0.3), SHOP.p(-0.7, 3.1, -1.2)]; g.quad(c[3]!, c[2]!, c[1]!, c[0]!); g.use(ROOF); g.quad(...([0, 1, 2, 3].map((k) => [c[k]![0], 3.3, c[k]![2]]) as [V3, V3, V3, V3]));
  g.use(L.frameDark); slab(g, SHOP, -0.7, 0, 0, 3.12, -1.3, 0.02); slab(g, SHOP, SHOP.len, 0, SHOP.len + 0.35, 3.12, -0.3, 0.02); slab(g, SHOP, 0, 0, SHOP.len, 0.12, -0.05, 0.05);
  const t = f.sub(0, w, 0, 0.16), o = { face: L.letterWhite, side: L.panelGrey }, cn = { weight: 0.25, track: 0.1 };
  const cw = textWidth('CN', 1.9, cn.weight, cn.track), lw = textWidth('LA TOUR', 0.94), u = w * 0.505 - cw / 2, base = 4.55;
  if (!hi) { g.use(L.letterWhite); for (const [a, b, h] of [[u - 0.55 - lw, u - 0.55, 0.62], [u, u + cw, 1.5], [u + cw + 0.55, u + cw + 0.55 + textWidth('TOWER', 0.94), 0.62]] as const) g.quad(t.p(a, base + 0.1), t.p(b, base + 0.1), t.p(b, base + 0.1 + h), t.p(a, base + 0.1 + h)); return; }
  g.use(REDBAR); for (let i = 0; i <= 6; i++) { const heavy = i % 2 === 0; g.quad(f.p(0, y(0, i / 6) - (i === 6 ? 0.2 : 0), heavy ? 0.12 : 0.05), f.p(w, y(w, i / 6) - (i === 6 ? 0.2 : 0), heavy ? 0.12 : 0.05), f.p(w, y(w, i / 6) + (heavy ? 0.13 : 0.07) - (i === 6 ? 0.16 : 0), heavy ? 0.12 : 0.05), f.p(0, y(0, i / 6) + (heavy ? 0.13 : 0.07) - (i === 6 ? 0.16 : 0), heavy ? 0.12 : 0.05)); for (const e of [0, 1]) g.quad(...(e ? [f.p(0, y(0, i / 6) + 0.1, 0.12), f.p(w, y(w, i / 6) + 0.1, 0.12), f.p(w, y(w, i / 6) + 0.1, 0.01), f.p(0, y(0, i / 6) + 0.1, 0.01)] : [f.p(0, y(0, i / 6), 0.01), f.p(w, y(w, i / 6), 0.01), f.p(w, y(w, i / 6), 0.12), f.p(0, y(0, i / 6), 0.12)]) as [V3, V3, V3, V3]); }
  g.use(L.frameDark); for (let i = 1; i < 7; i++) Q((w * i) / 7 - 0.02, (w * i) / 7 + 0.02, 0, 1, 0.012); g.use(REDBAR); Q(0, 0.09, 0, 1, 0.13); Q(w - 0.09, w, 0, 1, 0.13);
  g.use(L.panelWhite); for (const k of [0.02, 0.35, 0.68]) for (const e of [-0.22, w + 0.02]) { const p = f.p(e + 0.1, y(e < 0 ? 0 : w, k), -0.02); g.box(p[0], p[1], p[2], 0.22, 0.24, 0.22); }
  text(g, t, 'LA TOUR', u - 0.55 - lw, base, 0.94, { depth: 0.1, ...o }); text(g, t, 'CN', u, base - 0.08, 1.9, { depth: 0.14, ...cn, ...o }); text(g, t, 'TOWER', u + cw + 0.55, base, 0.94, { depth: 0.1, ...o });
  g.use(REDBAR); slab(g, f, u - 1.6 - lw, base - 0.3, u + cw + lw + 1.2, base - 0.2, 0, 0.42);
  letters(g, t, 'sans', 'Canada Lands Company', w * 0.505, 3.7, 0.26, { depth: 0.012, center: true, face: L.letterWhite, side: L.letterWhite });
  g.use(L.alu); for (let i = 0; i <= 14; i++) { const a = (SHOP.len * i) / 14; slab(g, SHOP, Math.max(0, a - 0.03), 0.12, Math.min(SHOP.len, a + 0.03), 3.1, 0, 0.06, 'tb'); } slab(g, SHOP, 0, 2.35, SHOP.len, 2.41, 0, 0.05, 'lr');
}

/** Upright panes in front of coloured panels, a sloping row above, a concrete coping behind. */
function gallery(g: Geo, hi: boolean): void {
  const H = 5.8, T = 6.55, tint: (keyof typeof HUES)[][] = [['wine', 'ink', 'wine', 'sky'], ['wine', 'sky', 'sky', 'sky', 'sun', 'sky', 'milk', 'sky', 'sky', 'sea', 'ink', 'ink', 'ink', 'wine'], ['sun', 'sky', 'milk', 'sky']];
  for (let k = 0; k < 3; k++) {
    const a = GALLERY[k]!, b = GALLERY[k + 1]!, c = COPING[k]!, d = COPING[k + 1]!, f = Face.from(a[0], a[1], b[0], b[1]), n = tint[k]!.length, w = f.len / n, P = (p: V2, q: V2, t: number, y: number): V3 => [lerp(p[0], q[0], t), y, lerp(p[1], q[1], t)];
    for (let i = 0; i < n; i++) { const h = tint[k]![i]!; g.use(HUES[h]); g.quad(f.p(w * i, 0.3), f.p(w * (i + 1), 0.3), f.p(w * (i + 1), H), f.p(w * i, H)); g.use(HUES[h === 'sky' ? 'milk' : h]); g.quad(P(a, b, i / n, H), P(a, b, (i + 1) / n, H), P(c, d, (i + 1) / n, T), P(c, d, i / n, T)); }
    if (hi) { g.use(L.frameDark); for (let i = 0; i <= n; i++) { slab(g, f, Math.min(f.len - 0.07, Math.max(0, w * i - 0.035)), 0.3, Math.min(f.len, Math.max(0.07, w * i + 0.035)), H, 0, 0.06, 'tb'); const p = P(a, b, i / n, H + 0.03), q = P(c, d, i / n, T + 0.03); beam(g, p, q, 0.07, 0.07, [0, 1, 0], false); } slab(g, f, 0, H - 0.08, f.len, H + 0.05, 0, 0.09); slab(g, f, 0, 3.6, f.len, 3.66, 0, 0.05, 'lr'); }
    g.use(CONCRETE); slab(g, f, 0, 0, f.len, 0.3, 0, 0.12);
  }
  g.use(CONCRETE); const up = COPING.map((p): V3 => [p[0], 0, p[1]]); run(g, up, [[0, T - 0.15], [0, 7.5], [-0.3, 7.5], [-0.3, 6.6]], false, true); g.use(M.concrete); field(g, [...COPING.map((p): V3 => [p[0], 6.62, p[1]]), [-613.1, 6.62, 335.4], [-616.9, 6.62, 329.5]]);
}

/** Steel walk round the south leg, on raking brackets. */
function catwalk(g: Geo): void {
  const y = 11.1, path: V2[] = [[-614.62, 338.6], [-614.62, 353.5], [-613.55, 356.1], [-606.15, 356.1], [-605.1, 353.5], [-605.1, 348]], deck = path.map((p): V3 => [p[0], y, p[1]]);
  g.use(M.galvanised); run(g, deck, [[1.25, -0.14], [0, -0.14], [0, 0], [1.25, 0]].map(([a, b]) => [-a!, b!] as V2), false, true); rail(g, deck.map(([a, b, c]): V3 => [a, b, c]), 1.1, { every: 2.5, bars: 1, metal: M.galvanised });
  for (let i = 0; i + 1 < path.length; i++) { const a = path[i]!, b = path[i + 1]!, L0 = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L0 / 2.5)), ux = (b[0] - a[0]) / L0, uz = (b[1] - a[1]) / L0; for (let k = 0; k < n; k++) { const s = ((k + 0.5) / n) * L0, x = a[0] + ux * s, z = a[1] + uz * s; beam(g, [x, y - 0.12, z], [x + uz * 1.2, y - 1.5, z - ux * 1.2], 0.08, 0.08, [0, 1, 0], false); } }
}

/** White box with a flat roof: panels and dark panes on three sides, the way in through a portal towards the square. */
function pavilion(g: Geo, hi: boolean): void {
  const E = 2.85, T = 3.42; g.use(L.panelWhite); g.extrude(PAVILION, 0, E, { top: false }); g.extrude(ringOffset(PAVILION, 0.14), E, T, { bottom: true, top: false }); g.use(ROOF); field(g, cap(g, ringOffset(PAVILION, 0.14), T));
  for (const f of Face.ring(PAVILION)) {
    const m = f.p(f.len / 2, 0); if (f.len < 2.5) continue; const west = m[0] < -650 && m[2] < 331, front = m[2] > 336 && m[0] < -649;
    const parts: [number, number][] = west ? [[0.4, f.len - 3.4]] : front ? [[0.3, f.len - 0.3]] : [[f.len * 0.12, f.len * 0.88]];
    for (const [a, b] of parts) { const q = f.sub(a, b, 0, 0.012); if (hi) window(g, q, rect(0, front ? 0.12 : 0.55, q.len, E - 0.25), { glass: front ? GL.lobby : GL.dim, frame: L.frameDark, depth: 0, mullions: Math.max(1, Math.round(q.len / 1.35) - 1), bar: 0.06 }, L.panelWhite); else { g.use(front ? GL.lobby : GL.dim); g.quad(q.p(0, 0.5), q.p(q.len, 0.5), q.p(q.len, E - 0.25), q.p(0, E - 0.25)); } }
    if (hi) { g.use(SEAM); const n = Math.round(f.len / 1.5); for (let i = 1; i < n; i++) { const u = (f.len * i) / n; if (parts.some(([a, b]) => u > a - 0.05 && u < b + 0.05)) continue; g.quad(f.p(u - 0.01, 0.05, 0.005), f.p(u + 0.01, 0.05, 0.005), f.p(u + 0.01, E, 0.005), f.p(u - 0.01, E, 0.005)); } }
    if (!front) continue;
    // portal: two white pylons and a beam a stride in front of the glass
    g.use(L.panelWhite); slab(g, f, 0.5, 0, 1.6, 3.2, 0, 1.3); slab(g, f, f.len - 0.75, 0, f.len - 0.35, 2.55, 0, 1.3); slab(g, f, 1.6, 2.55, f.len - 0.35, 3.2, 0, 1.3);
    if (hi) { const q = f.sub(0, f.len, 0, 1.31), o = { center: true, face: SIGN, side: SIGN, depth: 0.012 }; letters(g, q, 'geo', 'LA TOUR', 1.05, 2.42, 0.13, o); letters(g, q, 'geo', 'CN', 1.05, 1.98, 0.32, o); letters(g, q, 'geo', 'TOWER', 1.05, 1.74, 0.13, o); pair(g, q, 'Welcome', 'Bienvenue', (1.6 + f.len - 0.35) / 2, 2.75, 0.26, SIGN); }
  }
}

/** The whole foot in world coordinates. */
export function towerBase(hi: boolean): Geo {
  const g = new Geo(); eave(g, hi); entrance(g, hi); screen(g, hi); gallery(g, hi); pavilion(g, hi); if (hi) catwalk(g);
  for (const [x, z] of COLUMNS) { g.use(L.steelWhite); g.cylinder([x, 0.05, z], [x, under(x, z) - 0.02, z], 0.17, 0.17, hi ? 14 : 5, false); }
  // ring of plant rooms on the north side
  g.use(L.panelGrey); g.extrude(EAST, 0, 7.4, { top: false }); g.use(L.panelWhite); sweep(g, EAST, true, [[0, 7.3], [0.5, 7.35], [0.5, 9.1], [0, 9.1]]); g.use(M.concrete); g.cap(EAST, 8.7);
  g.use(LEANTO); for (const [x, z, w, d, h] of [[-605.85, 295.35, 16, 6, 2.6], [-573.85, 293.35, 13, 5, 3]] as const) g.box(x, 8.7 + h / 2, z, w, h, d, 'y');
  if (hi) for (const q of Face.ring(EAST)) { const m = q.p(q.len / 2, 0); if (q.len < 2 || m[2] < 296.4 || Math.hypot(m[0] + 609.85, m[2] - 329.35) > 36) continue; window(g, q.sub(0, q.len, 0, 0.02), rect(0.3, 0.6, q.len - 0.3, 5.4), { glass: GL.dim, frame: L.alu, depth: 0, mullions: 1, transoms: [0.5] }, L.panelGrey); }
  return g;
}

const post = (x: number, z: number, r: number) => ringRect(x - r, z - r, x + r, z + r);
/** What people walk around, world rings. */
export const TOWER_BASE_SOLID: number[][] = [ccw(flat(along(66.5, 0.6), [-663.8, 304.7], [-661.4, 304.7], [-661.4, 310.9], [-655, 310.9], along(34.8, 2), G0, G1, [-634.6, 319.2], [-632.9, 312.3], [-632.5, 290.6])), LOBBY, EAST, ccw(flat(...GALLERY, [-613.1, 335], [-617, 329])), PAVILION,
  ...COLUMNS.map((p) => post(p[0], p[1], 0.2)), ...POSTS.map((s) => { const p = SCREEN.p(SCREEN.len * s, 0, -0.55); return post(p[0], p[2], 0.25); }), post(GUTTER[0], GUTTER[1], 0.2)];
/** The hall behind the doors and the shop below the screen: pane corners for halls.ts. */
export const TOWER_PANES = { doors: [DOORS.p(0.1, 0, 0.08), DOORS.p(DOORS.len - 0.1, 0, 0.08)], shop: [SHOP.p(0, 0), SHOP.p(SHOP.len, 0)] };
export const TOWER_BASE_LIGHTS: PropLight[] = [
  { pos: [-658.2, 3.1, 312.3], color: [1, 0.86, 0.66], intensity: 9, range: 11, dir: [0, -1, 0.15], cone: 1.2 },
  { pos: [-649, 2.8, 319.7], color: [1, 0.84, 0.64], intensity: 8, range: 11, dir: [-0.2, -1, 0.2], cone: 1.25 },
  { pos: [-634.6, 9.6, 333.4], color: [1, 0.88, 0.7], intensity: 14, range: 17, dir: [0, -1, 0], cone: 1.1 },
];
