/**
 * Art Gallery of Ontario with Frank Gehry's additions of 2008: the Galleria Italia, 130 m of curved glass on Douglas fir ribs over
 * Dundas Street West, with its two free-standing sails at Beverley and McCaul (ago-front.ts), the gallery tower in blue titanium behind it with a
 * stair that winds out of its south wall, the older precast blocks, Walker Court's glass roof, and The Grange of 1817 towards the park.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { agoFront, CAP, DOWN, F, frontLights, OX, OZ, P, PIER, pierRings, platform, R, YARD } from './ago-front.ts';
import { clean, clamp, doors, Face, beam, gableSlopes, hip, lerp, lookFrom, PROFILE, rail, rect, ringCircle, sheet, slab, steps, sweep, TAU, window } from './kit.ts';
import { letters } from './letters.ts';
import { FacadeStyle, rec } from './facade.ts';
import { GL, L, litGlass, M } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const CAST = defineMaterial('lm.ago.precast', { color: [0.77, 0.73, 0.66], rough: 0.86, tex: 'concrete_wall' }), JOINT = defineMaterial('lm.ago.joint', { color: [0.42, 0.39, 0.34], rough: 0.95 }), SOFFIT = defineMaterial('lm.ago.soffit', { color: [0.47, 0.47, 0.46], rough: 0.64, metal: 0.25, noSnow: true });
const BLUE = ([[0.055, 0.44, 0.79], [0.06, 0.455, 0.81], [0.065, 0.47, 0.825], [0.05, 0.42, 0.77]] as [number, number, number][]).map((c, i) => defineMaterial(`lm.ago.titanium.${i}`, { color: c, rough: 0.42 + 0.03 * i, metal: 0.4 }));
const LETTER = defineMaterial('lm.ago.letter', { color: [0.16, 0.15, 0.14], rough: 0.5, metal: 0.4 }), SILVER = defineMaterial('lm.ago.silver', { color: [0.77, 0.77, 0.76], rough: 0.5, metal: 0.15 }), UNDER = defineMaterial('lm.ago.under', { color: [0.36, 0.31, 0.28], rough: 0.7, noSnow: true });
const BAYS = ([[0.37, 0.42, 0.41], [0.38, 0.43, 0.42], [0.36, 0.405, 0.4]] as [number, number, number][]).map((c, i) => defineMaterial(`lm.ago.bay.${i}`, { color: c, rough: 0.3, metal: 0.15, noSnow: true, emissive: [1, 0.8, 0.55], emit: 0.12, channel: Emit.Interior }));
const BRICK = defineMaterial('lm.ago.grange.brick', { color: [0.4, 0.25, 0.2], rough: 0.88, tex: 'brick_red' }), STONE = defineMaterial('lm.ago.grange.stone', { color: [0.74, 0.68, 0.57], rough: 0.85, tex: 'limestone' }), SHINGLE = defineMaterial('lm.ago.grange.roof', { color: [0.3, 0.33, 0.37], rough: 0.9 }), DOOR = defineMaterial('lm.ago.grange.door', { color: [0.1, 0.2, 0.15], rough: 0.4, coat: 0.4 }), SHUTTER = defineMaterial('lm.ago.grange.shutter', { color: [0.075, 0.085, 0.08], rough: 0.63 });
const BRONZE = defineMaterial('lm.ago.bronze', { color: [0.17, 0.14, 0.115], rough: 0.55, metal: 0.6 }), PATINA = defineMaterial('lm.ago.patina', { color: [0.25, 0.235, 0.17], rough: 0.5, metal: 0.6 }), GRAVEL = defineMaterial('lm.ago.gravel', { color: [0.55, 0.54, 0.51], rough: 0.95, tex: 'roof_gravel' }), SHRUB = defineMaterial('lm.ago.shrub', { color: [0.16, 0.25, 0.09], rough: 0.95, tex: 'grass' });

// ---------------------------------------------------------------- the older blocks// ---------------------------------------------------------------- the older blocks
/** Precast wall with its joints. */
function cast(g: Geo, hi: boolean, f: Face, v0: number, v1: number, courses: number[]): void {
  g.use(CAST); sheet(g, f, rect(0, v0, f.len, v1)); if (!hi) return; g.use(JOINT); const n = Math.max(1, Math.round(f.len / 2.45));
  for (let i = 1; i < n; i++) { const u = (i / n) * f.len; g.quad(f.p(u - 0.012, v0, 0.008), f.p(u + 0.012, v0, 0.008), f.p(u + 0.012, v1, 0.008), f.p(u - 0.012, v1, 0.008)); } for (const v of courses) g.quad(f.p(0, v - 0.012, 0.008), f.p(f.len, v - 0.012, 0.008), f.p(f.len, v + 0.012, 0.008), f.p(0, v + 0.012, 0.008));
}
const WB = R(-731.9, -1006.2, -737.9, -1005.8, -749.2, -1005.2, -758.5, -1004.7, -758.5, -975.2, -750.8, -975, -750.9, -970.7, -754.5, -970.8, -754.6, -950.8, -752.4, -950.7, -752.4, -946.4, -746.4, -946.3, -746.4, -977.5, -732.1, -977.3);
function westBlock(g: Geo, hi: boolean): void {
  Face.ring(WB).forEach((f, i) => { if (i < 10) cast(g, hi, f, 4.4, 12.9, i < 3 || i === 3 ? [6.9, 9.9] : [8.8]); else { g.use(CAST); sheet(g, f, rect(0, 4.4, f.len, 12.9)); } });
  g.use(GRAVEL); g.cap(WB, 12.7); g.use(CAP); sweep(g, WB, true, [[0.04, 12.82], [0.04, 12.98], [-0.4, 12.98], [-0.4, 12.5]]);
  // deep recess on Beverley Street: soffit, dark glass, pier with the name of the learning centre
  g.use(CAST); const s = F(-758.5, -1004.7, -758.5, -975.2); g.quad(s.p(0, 4.4, 0), s.p(0, 4.4, -2.6), s.p(s.len, 4.4, -2.6), s.p(s.len, 4.4, 0));
  cast(g, hi, s.sub(0, 5, 0, -2.45), 0.1, 4.4, []); cast(g, hi, F(-749.2, -1005.28, -756.05, -1004.9), 0.1, 4.4, []);
  const q0 = s.sub(5, s.len, 0, -2.44); g.use(GL.dim); g.quad(q0.p(0, 0.6), q0.p(q0.len, 0.6), q0.p(q0.len, 4.3), q0.p(0, 4.3)); if (hi) { g.use(L.frameDark); for (let i = 0; i <= 7; i++) { const u = clamp((i / 7) * q0.len, 0.06, q0.len - 0.06); slab(g, q0, u - 0.06, 0.6, u + 0.06, 4.3, 0, 0.08, 'tb'); } slab(g, q0, 0, 0.5, q0.len, 0.64, 0, 0.1, 'lr'); slab(g, q0, 0, 4.2, q0.len, 4.4, 0, 0.1, 'lrt'); }
  if (hi) { g.use(DOWN); for (let i = 0; i < 6; i++) g.disc(s.p(3 + i * 4.6, 4.38, -1.3), [0, -1, 0], 0.07, 8); g.use(LETTER); letters(g, s, 'geo', 'Art Gallery of Ontario', 2, 4.62, 0.52, { depth: 0.05, d: 0.004, tol: 0.014 }); const q = s.sub(0, 5, 0, -2.43); letters(g, q, 'geo', 'WESTON', 0.45, 2.12, 0.19, { d: 0.006, tol: 0.025 }); letters(g, q, 'geo', 'FAMILY', 0.45, 1.8, 0.19, { d: 0.006, tol: 0.025 }); letters(g, q, 'geo', 'learning', 1.72, 2.06, 0.27, { d: 0.006, tol: 0.025 }); letters(g, q, 'geo', 'centre', 1.72, 1.72, 0.27, { d: 0.006, tol: 0.025 }); }
  // saw-tooth north lights
  const n = 8, z0 = -1002.4, dz = 3.25, x0 = -757.2, x1 = -734.2; for (let i = 0; i < n; i++) {
    const a = z0 + i * dz, b = a + dz - 0.35, y = 12.7, h = 2.35; g.use(CAST); for (const [x, e] of [[x0, -1], [x1, 1]] as const) { const p = P(x, y, a), q = P(x, y, b), r = P(x, y + h, a), t = P(x, y + 0.5, b); if (e < 0) g.quad(p, q, t, r); else g.quad(q, p, r, t); }
    g.use(GL.clear); g.quad(P(x1, y + 0.4, a), P(x0, y + 0.4, a), P(x0, y + h - 0.15, a), P(x1, y + h - 0.15, a)); g.use(CAST); g.quad(P(x1, y, a), P(x0, y, a), P(x0, y + 0.4, a), P(x1, y + 0.4, a)); g.quad(P(x1, y + h - 0.15, a), P(x0, y + h - 0.15, a), P(x0, y + h, a), P(x1, y + h, a)); g.quad(P(x0, y, b), P(x1, y, b), P(x1, y + 0.5, b), P(x0, y + 0.5, b)); g.use(CAP); g.quad(P(x0, y + h, a), P(x0, y + 0.5, b), P(x1, y + 0.5, b), P(x1, y + h, a));
  }
}
/** The block at McCaul Street, where the east sail leans over it. */
const EB = [-591.6, -994.1, -591.6, -1000.7, -595.1, -1000.4, -596.8, -1002.2, -604.8, -1004.3, -611, -1005, -618.5, -1005.2];
function eastBlock(g: Geo, hi: boolean): void {
  for (let i = 0; i + 3 < EB.length; i += 2) { const f = F(EB[i]!, EB[i + 1]!, EB[i + 2]!, EB[i + 3]!).sub(0, Math.hypot(EB[i + 2]! - EB[i]!, EB[i + 3]! - EB[i + 1]!), 0, 0.03); cast(g, hi, f, i < 4 ? 0.1 : YARD.top, i === 2 ? 11 : 13.75, i === 0 ? [2.1, 5.5, 9] : [9]); if (i === 0 && hi) { g.use(LETTER); letters(g, f, 'geo', 'Art Gallery of Ontario', 0.75, 5.62, 0.5, { depth: 0.05, d: 0.004, tol: 0.014 }); } }
  g.use(CAP); sweep(g, R(...EB), false, [[0.06, 13.6], [0.06, 13.8], [-0.5, 13.8], [-0.5, 13.3]]);
}
/** Walker Court's glass roof and the drum of its stair. */
function roofs(g: Geo, hi: boolean): void {
  const c = F(-707, -949.8, -677.6, -949.8), y = 13.6; g.use(GL.clear); gableSlopes(g, c, 0, c.len, y, 4.4, 0, -26); g.use(CAP); sheet(g, c.sub(0, c.len, 0, -26).back(), [[0, y], [c.len, y], [c.len / 2, y + 4.4]]);
  if (hi) { for (let i = 0; i <= 13; i++) for (const s of [0, 1]) beam(g, c.p(s ? c.len : 0, y + 0.05, -i * 2), c.p(c.len / 2, y + 4.45, -i * 2), 0.09, 0.1); for (const s of [0, 1]) for (const t of [0.33, 0.66]) beam(g, c.p(s ? lerp(c.len, c.len / 2, t) : (c.len / 2) * t, y + 4.4 * t + 0.05, 0), c.p(s ? lerp(c.len, c.len / 2, t) : (c.len / 2) * t, y + 4.4 * t + 0.05, -26), 0.07, 0.08); }
  // drum of the Walker Court stair where it climbs out of the glass roof into the tower
  const q = P(-692.9, 0, -952.4); g.use(CAP); g.lathe(q[0], q[2], [[3.4, 13.4], [3.4, 32.4]], hi ? 28 : 8, [Math.PI, TAU]); g.use(SOFFIT); g.cap(ringCircle(q[0], q[2], 3.4, hi ? 28 : 8), 32.4); if (hi) { g.use(GL.warm); for (let i = 0; i < 16; i++) { const a = Math.PI + (i / 16) * Math.PI, b2 = Math.PI + ((i + 1) / 16) * Math.PI, w = (t: number, h: number): V3 => [q[0] + Math.cos(t) * 3.43, h, q[2] + Math.sin(t) * 3.43]; for (const s of [0, 7]) { const h0 = 17.6 + s + i * 0.34, h1 = h0 + 0.34; g.quad(w(b2, h1), w(a, h0), w(a, h0 + 1.5), w(b2, h1 + 1.5)); } } }
}

// ---------------------------------------------------------------- the blue tower
const TX = [-723.2, -661.9], TZ = [-949.7, -924.6], TY = [12, 39.4];
/** The grey glass in its south wall, west and east end, foot and top, panes and rows: broad above, narrower below. */
const BAY = [[-706.4, -678.8, 22.7, 36.7, 18, 4], [-703.6, -682.3, 15.3, 22.7, 14, 2]] as const;
function tower(g: Geo, hi: boolean): void {
  const r = R(TX[0]!, TZ[0]!, TX[0]!, TZ[1]!, TX[1]!, TZ[1]!, TX[1]!, TZ[0]!), rnd = rng(39), rows = 24, h = (TY[1]! - TY[0]!) / rows;
  Face.ring(r).forEach((f, side) => {
    if (!hi) { g.use(BLUE[1]!); sheet(g, f, rect(0, TY[0]!, f.len, TY[1]!)); return; }
    // shingles of tinted titanium, no two batches quite the same blue
    for (let j = 0; j < rows; j++) { let u = 0; const v0 = TY[0]! + j * h, v1 = v0 + h; while (u < f.len - 0.01) { let w = 2.1 + rnd() * 2.6; if (f.len - u - w < 1.6) w = f.len - u; const hid = side === 1 && BAY.some((q) => u >= q[0] - TX[0]! && u + w <= q[1] - TX[0]! && v0 >= q[2] && v1 <= q[3]); if (!hid) { const d = 0.004 + 0.012 * rnd(); g.use(BLUE[Math.min(3, Math.floor(rnd() * rnd() * 4.6))]!); g.quad(f.p(u, v0, d), f.p(u + w, v0, d), f.p(u + w, v1, d), f.p(u, v1, d)); } u += w; } }
  });
  g.use(CAP); sweep(g, r, true, [[0.03, TY[1]! - 0.05], [0.03, TY[1]! + 0.12], [-0.5, TY[1]! + 0.12], [-0.5, TY[1]! - 1]]); g.use(L.panelGrey); g.cap(r, TY[1]! - 0.9); g.use(SOFFIT); g.cap(r, TY[0]!, false);
  for (const [x0, z0, x1, z1] of [[-717.1, -944.1, -708.5, -936.9], [-696, -944.2, -688.8, -933], [-676.3, -944.3, -667.7, -937.1]] as const) { g.use(L.panelWhite); g.extrude(R(x0, z0, x0, z1, x1, z1, x1, z0), TY[1]! - 0.9, TY[1]! + 3.6, { bottom: false }); }
  // the bay towards Grange Park: grey glass with blinds of pale metal behind it, flush with the titanium
  const rn = rng(7); for (const [x0, x1, y0, y1, nx, ny] of BAY) {
    const b = F(x0, TZ[1]!, x1, TZ[1]!), D = 0.07, w = b.len / nx, h2 = (y1 - y0) / ny; g.use(SOFFIT); slab(g, b, 0, y0, b.len, y1, 0, D - 0.012);
    if (hi) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { g.use(BAYS[Math.floor(rn() * 3)]!); g.quad(b.p(i * w + 0.02, y0 + j * h2 + 0.025, D), b.p((i + 1) * w - 0.02, y0 + j * h2 + 0.025, D), b.p((i + 1) * w - 0.02, y0 + (j + 1) * h2 - 0.025, D), b.p(i * w + 0.02, y0 + (j + 1) * h2 - 0.025, D)); } else { g.use(BAYS[0]!); sheet(g, b, rect(0, y0, b.len, y1), [], D); }
  }
  twist(g, hi);
}
/** The stair between the fourth and fifth floor: a ribbon of silver metal with a band of glass that winds out over The Grange, one turn and a half, and back in. Somebody in the park sees it climb from left to right. */
function twist(g: Geo, hi: boolean): void {
  const n = hi ? 54 : 12, c: V2 = [-701.5 - OX, -921.7 - OZ], ri = 1.5, ro = 4.7, at = (i: number) => ({ a: -0.12 - (i / n) * (1.5 * TAU - 0.24), y: 22.1 + (i / n) * 9.1 }), w = (i: number, r: number, h: number): V3 => { const q = at(i); return [c[0] + Math.cos(q.a) * r, q.y + h, c[1] + Math.sin(q.a) * r]; };
  const wall = (r: number, h0: number, h1: number, i: number, out: boolean) => { const a = w(i, r, h0), b = w(i + 1, r, h0), d = w(i + 1, r, h1), e = w(i, r, h1); if (out) g.quad(a, b, d, e); else g.quad(b, a, e, d); };
  for (let i = 0; i < n; i++) {
    g.use(SILVER); wall(ro, -0.4, 1.15, i, true); wall(ro, 2.45, 2.8, i, true); wall(ri, -0.4, 2.8, i, false); g.use(GL.warm); wall(ro - 0.06, 1.15, 2.45, i, true);
    g.use(UNDER); g.quad(w(i, ri, -0.4), w(i + 1, ri, -0.4), w(i + 1, ro, -0.4), w(i, ro, -0.4)); g.use(SILVER); g.quad(w(i + 1, ri, 2.8), w(i, ri, 2.8), w(i, ro, 2.8), w(i + 1, ro, 2.8));
  }
  // where it leaves the wall, below on the right, and goes in again, above on the left
  for (const [x0, x1, y] of [[-699.1, -696.3, 21.7], [-706.5, -703.2, 31]] as const) { const z0 = -924.7, z1 = -921.6; g.use(SILVER); g.extrude(R(x0, z0, x0, z1, x1, z1, x1, z0), y, y + 1.2, { bottom: true }); g.extrude(R(x0, z0, x0, z1, x1, z1, x1, z0), y + 2.5, y + 3, { bottom: true }); g.use(GL.warm); g.extrude(R(x0 + 0.06, z0, x0 + 0.06, z1 - 0.06, x1 - 0.06, z1 - 0.06, x1 - 0.06, z0), y + 1.2, y + 2.5, { bottom: false }); }
}

// ---------------------------------------------------------------- The Grange
function grange(g: Geo, hi: boolean): void {
  const main = R(-695.9, -923.6, -695.9, -908.8, -676.3, -908.7, -676.1, -923.6), wing = R(-712.2, -924.1, -712.2, -916.9, -703.1, -916.8, -703, -911.6, -695.8, -911.6, -695.8, -923.6), E = 7.2, W3 = { frame: L.frameWhite, depth: 0.14, t: 0.07, mullions: 2, transoms: [0.25, 0.5, 0.75], bar: 0.035 }, rnd = rng(17);
  const win = (f: Face, u: number, v: number, w: number, h: number): V2[] => { const l = rect(u - w / 2, v, u + w / 2, v + h); window(g, f, l, { ...W3, glass: litGlass(rnd()) }, BRICK, !hi); if (hi) { g.use(STONE); slab(g, f, u - w / 2 - 0.12, v - 0.16, u + w / 2 + 0.12, v, 0, 0.09); slab(g, f, u - w / 2 - 0.1, v + h, u + w / 2 + 0.1, v + h + 0.26, 0, 0.03); g.use(SHUTTER); for (const s of [-1, 1]) slab(g, f, u + (s < 0 ? -w - 0.02 : w / 2 + 0.05), v - 0.02, u + (s < 0 ? -w / 2 - 0.05 : w + 0.02), v + h + 0.02, 0, 0.045); } return l; };
  Face.ring(main).forEach((f, i) => {
    const holes: V2[][] = []; if (i === 1) { for (const k of [0, 1, 3, 4]) holes.push(win(f, 2 + k * 3.9, 1.25, 1.15, 2.15)); for (let k = 0; k < 5; k++) holes.push(win(f, 2 + k * 3.9, 4.35, 1.15, 1.95)); holes.push(rect(8.85, 0.5, 10.75, 3.35)); } else if (i !== 3) for (const v of [1.25, 4.35]) for (const t of [0.22, 0.5, 0.78]) holes.push(win(f, f.len * t, v, 1.1, 2));
    g.use(BRICK); sheet(g, f, rect(0, 0.1, f.len, E), hi ? holes : []); if (!hi) return; g.use(STONE); slab(g, f, 0, 0.1, f.len, 0.55, 0, 0.07, 'b'); slab(g, f, 0, 3.75, f.len, 3.92, 0, 0.05, 'b');
  });
  Face.ring(wing).forEach((f, i) => { const holes: V2[][] = []; if (i === 1 || i === 3) for (const v of [1.25, 4]) for (let k = 0; k < (i === 1 ? 3 : 2); k++) holes.push(win(f, ((k + 0.5) / (i === 1 ? 3 : 2)) * f.len, v, 1.1, 1.8)); g.use(BRICK); sheet(g, f, rect(0, 0.1, f.len, 6.6), hi ? holes : []); });
  // eaves, hipped roofs, chimneys, the pediment over the three middle bays with its round window
  const [x0, z0, x1, z1] = [-695.9 - OX, -923.6 - OZ, -676.1 - OX, -908.7 - OZ], o = 0.45; g.use(L.frameWhite); sweep(g, main, true, PROFILE.cornice(o, 0.5), E - 0.32); g.use(SHINGLE); hip(g, x0 - o, z0 - o, x1 + o, z1 + o, E + 0.18, 3, 0.25); g.cap(wing, 6.95); g.use(L.frameWhite); sweep(g, wing, true, [[0, 6.4], [0.3, 6.6], [0.3, 6.95], [0, 6.95]]);
  g.use(BRICK); for (const [x, z] of [[-693.6, -916], [-678.4, -916], [-709.5, -920.5]] as const) { const p = P(x, 0, z); g.box(p[0], 9.6, p[2], 0.8, 3.6, 1.5); } const s = Face.ring(main)[1]!, f = s.sub(5.2, 14.4, 0, 0.12); g.use(BRICK); sheet(g, f, [[0, E - 0.4], [f.len, E - 0.4], [f.len, E + 0.3], [f.len / 2, E + 2.35], [0, E + 0.3]]); g.use(SHINGLE); gableSlopes(g, f, -0.35, f.len + 0.35, E + 0.42, 2.25, 0.3, -6);
  if (hi) { g.use(L.frameWhite); slab(g, f, -0.3, E - 0.08, f.len + 0.3, E + 0.18, 0, 0.32); for (const q of [0, 1]) { const a: V2 = [q ? f.len + 0.3 : -0.3, E + 0.32], b: V2 = [f.len / 2, E + 2.5]; beam(g, f.p(a[0], a[1], 0.16), f.p(b[0], b[1], 0.16), 0.32, 0.2, [0, 1, 0]); } g.use(GL.dim); const c = f.p(f.len / 2, E + 1.12, 0.02); g.disc(c, f.n, 0.42, 20); g.use(STONE); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU, q = (t: number, r: number, d: number) => f.p(f.len / 2 + Math.cos(t) * r, E + 1.12 + Math.sin(t) * r, d); g.quad(q(a, 0.42, 0.05), q(a, 0.56, 0.05), q(b, 0.56, 0.05), q(b, 0.42, 0.05)); } }
  // stone porch: four columns at the wall, two in front of them, a door with side lights and a fan
  g.use(STONE); g.extrude(R(-689.5, -908.8, -689.5, -907.1, -687.8, -907.1, -687.8, -905.7, -684.8, -905.7, -684.8, -907.1, -683.1, -907.1, -683.1, -908.8), 0.1, 0.55); steps(g, F(-687.4, -905.7, -685.2, -905.7), 0, 2.2, 0.15, 2, 0.2, 0.32); for (const [x, z] of [[-689.2, -907.45], [-687.35, -907.45], [-685.25, -907.45], [-683.4, -907.45], [-687.35, -906.05], [-685.25, -906.05]] as const) { const p = P(x, 0, z); g.lathe(p[0], p[2], hi ? [[0.24, 0.55], [0.24, 0.68], [0.2, 0.7], [0.165, 3.4], [0.23, 3.45], [0.23, 3.55]] : [[0.2, 0.55], [0.17, 3.55]], hi ? 14 : 5); }
  g.extrude(R(-689.7, -908.75, -689.7, -906.95, -687.95, -906.95, -687.95, -905.6, -684.65, -905.6, -684.65, -906.95, -682.9, -906.95, -682.9, -908.75), 3.55, 4.1, { bottom: true }); const d = s.sub(8.85, 10.75, 0.55, -0.02); if (hi) { g.use(L.frameWhite); slab(g, d, 0, 0, 1.9, 2.8, -0.12, -0.06); doors(g, d, 0.42, 1.48, 2.15, 1, { frame: DOOR, glass: DOOR, pull: L.brass, d: -0.05, rail: 0.12, panel: 0.7 }); g.use(GL.warm); for (const u of [0.08, 1.52]) g.quad(d.p(u, 0.7, -0.05), d.p(u + 0.3, 0.7, -0.05), d.p(u + 0.3, 2.1, -0.05), d.p(u, 2.1, -0.05)); g.quad(d.p(0.42, 2.25, -0.05), d.p(1.48, 2.25, -0.05), d.p(1.48, 2.68, -0.05), d.p(0.42, 2.68, -0.05)); } else { g.use(DOOR); sheet(g, d, rect(0, 0, 1.9, 2.8), [], 0.14); }
}

// ---------------------------------------------------------------- things on the pavement
function pavement(g: Geo): void {
  // glass guards round the planted strip on Beverley Street
  const y = 0.15; g.use(PIER); g.extrude(R(-762.2, -1001.5, -762.2, -951, -761.9, -951, -761.9, -1001.5), 0.1, 0.42); rail(g, [P(-762.05, 0.42, -1001.4), P(-762.05, 0.42, -951.1)], 0.95, { every: 2.1, r: 0.02, bars: 0, glass: GL.rail, metal: CAP }); rail(g, [P(-758.7, y, -1001.45), P(-762.05, y + 0.27, -1001.45)], 0.95, { every: 1.7, r: 0.02, bars: 0, glass: GL.rail, metal: CAP }); g.use(M.soil); g.cap(R(-761.9, -1001.4, -761.9, -951, -758.7, -951, -758.7, -1001.4), 0.24);
  const r = rng(5); g.use(SHRUB); for (let i = 0; i < 28; i++) { const p = P(-761.2 + r() * 1.9, 0.45, -1000.6 + i * 1.77); g.ellipsoid(p, [0.45 + r() * 0.24, 0.3 + r() * 0.22, 0.5 + r() * 0.25], 6, 4); }
  // dark bronze by the corner of McCaul Street: cushions of old sofas piled into an elephant that balances on a ball, a shape of our own
  g.use(BRONZE); const c = P(-586.4, 0.15, -997), q = (x: number, yy: number, z: number, a: number, b: number, d: number) => g.ellipsoid([c[0] + x, c[1] + yy, c[2] + z], [a, b, d], 14, 9); g.cylinder([c[0], 0.12, c[2]], [c[0], 0.24, c[2]], 1.15, 1.15, 28); q(0, 0.82, 0, 0.72, 0.72, 0.72); q(0.05, 2.1, 0.1, 0.95, 0.72, 1.35); q(-0.05, 2.75, 0.5, 0.75, 0.5, 0.8); q(0, 3.0, -1.05, 0.62, 0.6, 0.55); q(0.05, 2.35, -1.65, 0.2, 0.6, 0.2); q(0.1, 1.72, -1.75, 0.15, 0.45, 0.24); for (const s of [-1, 1]) { q(s * 0.72, 3.0, -0.8, 0.12, 0.5, 0.42); q(s * 0.55, 1.5, 0.95, 0.3, 0.62, 0.36); q(s * 0.62, 1.55, -0.6, 0.28, 0.6, 0.32); }
  // the big bronze by Henry Moore stood at that corner for forty years and has been in Grange Park since 2017: two heavy forms that lean towards each other, one of them with a hole
  const k = P(MOORE[0]!, 0, MOORE[1]!); g.use(PIER); g.cylinder([k[0], 0.02, k[2]], [k[0], 0.2, k[2]], 3.3, 3.3, 36); g.use(PATINA);
  // a form is a heavy band that rises from one foot, broadens over the top and comes down to the other: path in the plane it stands in, half thickness in that plane and across it, lean of the top
  const form = (path: V2[], a: (t: number) => number, b: (t: number) => number, z: number, lean: number) => {
    const n = 22, m = path.length - 1, at = (t: number): V2 => { const s = clamp(t, 0, 0.99999) * m, i = Math.floor(s), f = s - i, q = [path[Math.max(0, i - 1)]!, path[i]!, path[i + 1]!, path[Math.min(m, i + 2)]!] as const; return [0, 1].map((e) => 0.5 * (2 * q[1][e]! + (q[2][e]! - q[0][e]!) * f + (2 * q[0][e]! - 5 * q[1][e]! + 4 * q[2][e]! - q[3][e]!) * f * f + (3 * q[1][e]! - q[0][e]! - 3 * q[2][e]! + q[3][e]!) * f * f * f)) as V2; };
    g.loft(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, c = at(t), p = at(Math.max(0, t - 0.02)), q = at(Math.min(1, t + 0.02)), l = Math.hypot(q[0] - p[0], q[1] - p[1]), u: V2 = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; return Array.from({ length: 18 }, (_, j) => { const w = (j / 18) * TAU, e = Math.cos(w) * a(t), y = c[1] + u[1] * e; return [k[0] + c[0] + u[0] * e, 0.2 + Math.max(0, y), k[2] + z + Math.sin(w) * b(t) + lean * (y / 3) ** 2] as V3; }); }), { closed: true });
  }, hump = (t: number) => Math.sin(Math.PI * clamp(t, 0, 1));
  form([[-2.95, -0.1], [-3, 1], [-2.75, 2.15], [-2.05, 2.8], [-1.3, 2.45], [-0.95, 1.35], [-1.2, -0.1]], (t) => 0.36 + 0.34 * hump(t * 0.9) + 0.22 * t, (t) => 0.62 + 0.42 * hump(t * 1.1), -0.25, 0.35);
  form([[0.35, -0.1], [0.2, 1.05], [0.6, 2.3], [1.55, 2.95], [2.5, 2.6], [2.95, 1.5], [2.65, -0.1]], (t) => 0.44 + 0.27 * hump(t * 0.95), (t) => 0.58 + 0.36 * hump(t), 0.3, -0.45);
}
/** Where the bronze stands in the park. */
const MOORE = [-731.1, -852.8];

function build(hi: boolean, glass: Geo | null = null): Geo {
  const g = new Geo(); agoFront(g, hi, cast, glass); westBlock(g, hi); eastBlock(g, hi); roofs(g, hi); tower(g, hi); grange(g, hi); if (hi) pavement(g);
  return clean(g);
}

const BASE = [-592, -997.4, -595.2, -997.3, -604, -1000.5, -604.3, -1003.6, -618.5, -1004.7, -635.6, -1005.4, -651.2, -1006.2, -661.6, -1006.6, -692.7, -1006.6, -719.5, -1006.3, -737.9, -1005.2, -756, -1004.8, -756, -975.2, -751, -975, -751, -951, -752.4, -946.4, -723.3, -946.4, -723.3, -925.3, -640.4, -923.2, -640.4, -975.5, -610.8, -975.2, -610.8, -979.1, -583.7, -978.7, -583.6, -985, -596.4, -985.1, -596.4, -994.7, -591.8, -994.1];
const ANNEX = [-754.7, -944.5, -759, -944.5, -759.3, -919.3, -729, -918.9, -729, -917.1, -719.5, -917, -719.4, -924.2, -723.3, -924.3, -723.3, -946.4, -754.7, -946.4], cream = { wall: [203, 193, 172] as [number, number, number], trim: [120, 116, 108] as [number, number, number], glass: [70, 80, 84] as [number, number, number], use: 4 as const, seed: 26, groundH: 4.4, floorH: 4.4, bayW: 4.4 };
export const artGallery: LandmarkDef = {
  id: 'art-gallery', name: 'Art Gallery of Ontario', blurb: 'Founded in 1900 and housed at first in The Grange, a brick manor of 1817. Frank Gehry, who grew up around the corner, wrapped it in glass, Douglas fir and blue titanium in 2008.', x: OX, z: OZ, yaw: 0,
  clear: [[-766, -1018, -766, -904, -666, -904, -666, -924, -582, -924, -582, -1018]], view: lookFrom(-786, -1034, -735, -1004),
  build() {
    const lights: PropLight[] = [...frontLights(), { pos: P(-686.3, 3.2, -906.4), color: [1, 0.78, 0.5], intensity: 9, range: 9 }, { pos: P(-757.4, 4.1, -996), color: [1, 0.88, 0.7], intensity: 14, range: 10, dir: [0, -1, 0], cone: 1.2 }], panes = new Geo(), geo = build(true, panes);
    return {
      geo, far: build(false), panes, lights,
      buildings: [
        rec(BASE, 0, 4.4, FacadeStyle.Blank, cream),
        rec([-731.9, -1006.2, -732.1, -977.3, -746, -977.5, -746.4, -946.3, -723.1, -946.3, -723.1, -949.8, -717, -949.8, -716.4, -977, -705, -976.9, -704.9, -978.8, -679.1, -978.6, -679.1, -976.7, -667.6, -976.5, -667.9, -949.4, -661.7, -949.4, -662, -923.6, -643.9, -923.2, -643.5, -943.4, -640.2, -943.4, -640.1, -949.4, -643.5, -949.5, -643.2, -968.7, -639.9, -968.7, -639.8, -975.5, -631.4, -975.5, -631.5, -985.7, -651.6, -985.9, -651.2, -1006.7, -661.6, -1007.2, -692.7, -1007.1, -719.5, -1007], 4.4, 19.4, FacadeStyle.Blank, cream),
        rec([-754.7, -946.4, -754.8, -925.3, -723.3, -925.3, -723.3, -946.4], 4.4, 19.4, FacadeStyle.StoneGrid, { ...cream, bayW: 4.2, floorH: 4.8 }),
        rec([-717, -949.6, -667.8, -949.6, -667.6, -976.5, -679.1, -976.7, -679.1, -978.6, -704.9, -978.8, -705, -976.9, -716.4, -977], 4.4, 13.4, FacadeStyle.Blank, cream),
        rec([-618.5, -1005.2, -635.6, -1005.9, -651.2, -1006.7, -651.6, -985.9, -631.5, -985.7, -631.4, -975.5, -610.8, -975.2, -610.8, -979.1, -583.7, -978.7, -583.6, -985, -596.5, -985.1, -596.4, -994.7, ...EB.slice(0, -2)], 4.4, 13.4, FacadeStyle.Blank, cream),
        rec(ANNEX, 0, 11, FacadeStyle.BrickWarehouse, { wall: [128, 76, 58], trim: [96, 90, 82], glass: [58, 66, 70], floorH: 3.4, groundH: 3.6, bayW: 4.4, use: 4, seed: 41 }),
        rec([-723, -949.5, -723, -925.3, -662, -924.8, -662, -949.3], 4.4, 12, FacadeStyle.Blank, cream),
      ],
      solid: [BASE, [-758.5, -1004.7, -758.5, -1000.5, -756, -1000.5, -756, -1004.8], ANNEX, [-712.2, -924.2, -712.2, -916.9, -703.1, -916.8, -703, -911.6, -695.9, -911.6, -695.9, -908.8, -676.3, -908.7, -676.1, -924], [-689.5, -908.8, -689.5, -907.1, -687.8, -907.1, -687.8, -905.7, -684.8, -905.7, -684.8, -907.1, -683.1, -907.1, -683.1, -908.8], [-762.2, -1001.5, -762.2, -951, -754, -951, -754, -1001.5], ringCircle(-586.4, -997, 1.2, 8), ringCircle(MOORE[0]!, MOORE[1]!, 3.4, 12), platform(), ...pierRings()],
    };
  },
};
