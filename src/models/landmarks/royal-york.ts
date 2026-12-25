/**
 * Fairmont Royal York: the railway château opposite Union Station. The three slabs, the tower and its wings carry their
 * hundreds of plain windows through the facade shader; the Front Street base, arcades, balconies, copper and roof sign
 * are modelled. Levels follow the City's 3-D survey. Local frame: x along Front Street from the tower axis, z towards the street.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, arch, archivolt, beam, boss, clean, doors, lerp, lookFrom, rect, reveal, ringRect, sheet, slab, sweep, text, worldRing } from './kit.ts';
import { flag } from './dress.ts';
import { letters } from './letters.ts';
import { GL, L, M } from './mats.ts';
import { FacadeStyle, rec, type BuildingRec } from './facade.ts';
import { hall as pane } from './halls.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -97.3, OZ = 107.3, YAW = -0.0056, world = worldRing(OX, OZ, YAW);
const STONE = defineMaterial('lm.ry.limestone', { color: [0.72, 0.665, 0.575], rough: 0.86, tex: 'limestone' });
const SMOOTH = defineMaterial('lm.ry.limestone.smooth', { color: [0.73, 0.675, 0.587], rough: 0.82, tex: 'plaster' });
const CARVED = defineMaterial('lm.ry.carving', { color: [0.5, 0.455, 0.385], rough: 0.92 });
/** Eighty years of rain: pale and greyish, not the green of new patina. */
const COPPER = defineMaterial('lm.ry.copper', { color: [0.42, 0.555, 0.475], rough: 0.72, tex: 'copper_patina' });
const SHADE = defineMaterial('lm.ry.recess', { color: [0.4, 0.36, 0.3], rough: 0.95 });
const SEAM = defineMaterial('lm.ry.copper.seam', { color: [0.3, 0.42, 0.36], rough: 0.7 });
const AWNING = defineMaterial('lm.ry.awning', { color: [0.41, 0.045, 0.08], rough: 0.85, translucent: 0.25 });
const FRAME = defineMaterial('lm.ry.frame', { color: [0.15, 0.15, 0.135], rough: 0.5, metal: 0.4 });
const FLAGRED = defineMaterial('lm.ry.flag.red', { color: [0.74, 0.07, 0.085], rough: 0.8, translucent: 0.12 });
const FLAGWHITE = defineMaterial('lm.ry.flag.white', { color: [0.9, 0.9, 0.9], rough: 0.8, translucent: 0.1 });
const POD = 20.6, DOOR = 19.7, SLABTOP = 58.1, WINGTOP = 81.5, TOP = 92.2, EAVE = 98.3, RIDGE = 110.5;

/** Punched window with a cross bar. */
function win(g: Geo, hi: boolean, f: Face, l: V2[], d = 0.35, glass: number = GL.dim, bars = 1): void {
  g.use(SMOOTH); reveal(g, f, l, 0, -d); g.use(glass); sheet(g, f, l, [], -d); if (!hi) return; g.use(FRAME); const u0 = l[0]![0], u1 = l[1]![0], v0 = l[0]![1], v1 = l[2]![1], q = 0.05 - d;
  for (let i = 1; i <= bars; i++) { const u = lerp(u0, u1, i / (bars + 1)); g.quad(f.p(u - 0.04, v0, q), f.p(u + 0.04, v0, q), f.p(u + 0.04, v1, q), f.p(u - 0.04, v1, q)); } const v = lerp(v0, v1, 0.66); g.quad(f.p(u0, v - 0.04, q), f.p(u1, v - 0.04, q), f.p(u1, v + 0.04, q), f.p(u0, v + 0.04, q));
}
function balcony(g: Geo, hi: boolean, f: Face, u: number, v: number, w: number, d = 0.75): void {
  g.use(SMOOTH); slab(g, f, u - w / 2, v, u + w / 2, v + 1.05, 0, d); if (!hi) return; slab(g, f, u - w / 2 - 0.08, v + 0.95, u + w / 2 + 0.08, v + 1.1, 0, d + 0.08); slab(g, f, u - w / 2 - 0.06, v - 0.12, u + w / 2 + 0.06, v + 0.08, 0, d + 0.06);
  for (const s of [-1, 1]) { const a = u + s * w * 0.33; g.quad(f.p(a - 0.16, v - 0.95, 0), f.p(a + 0.16, v - 0.95, 0), f.p(a + 0.16, v - 0.12, d * 0.8), f.p(a - 0.16, v - 0.12, d * 0.8)); for (const e of [-1, 1]) { const x = a + e * 0.16; if (e > 0) g.face3(f.p(x, v - 0.95, 0), f.p(x, v - 0.12, 0), f.p(x, v - 0.12, d * 0.8)); else g.face3(f.p(x, v - 0.95, 0), f.p(x, v - 0.12, d * 0.8), f.p(x, v - 0.12, 0)); } }
}
function awning(g: Geo, f: Face, u: number, v: number, w: number): void {
  const a = u - w / 2, b = u + w / 2, t = v + 2.5, d = 1.25, P = (x: number, y: number, z: number) => f.p(x, y, z); g.use(AWNING); g.quad(P(a, v, d), P(b, v, d), P(b, t, 0.06), P(a, t, 0.06)); g.quad(P(b, v, d - 0.02), P(a, v, d - 0.02), P(a, t, 0.04), P(b, t, 0.04)); g.quad(P(a, v - 0.28, d), P(b, v - 0.28, d), P(b, v, d), P(a, v, d)); g.quad(P(b, v - 0.28, d - 0.02), P(a, v - 0.28, d - 0.02), P(a, v, d - 0.02), P(b, v, d - 0.02));
  g.face3(P(a, v, 0.04), P(a, v, d), P(a, t, 0.05)); g.face3(P(b, v, d), P(b, v, 0.04), P(b, t, 0.05)); g.face3(P(a + 0.01, v, d), P(a + 0.01, v, 0.04), P(a + 0.01, t, 0.05)); g.face3(P(b - 0.01, v, 0.04), P(b - 0.01, v, d), P(b - 0.01, t, 0.05));
}
/** Three-light window group under one big arch, laid over a plain wall. */
function group(g: Geo, hi: boolean, f: Face, u: number, v0: number, v1: number): void {
  const r = 1.55, vs = v1 - r; g.use(hi ? GL.dim : SHADE); sheet(g, f, arch(u - r, v0, u + r, vs, r, hi ? 10 : 5), [], hi ? 0.03 : 0.12); if (!hi) return;
  g.use(SMOOTH); archivolt(g, f, u, vs, r, 0.42, 0.26, 10, v0, true); const q = 0.5, n: V2[] = [[u - r, vs - 0.6], [u + r, vs - 0.6]]; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; n.push([u + Math.cos(a) * r, vs + Math.sin(a) * r]); }
  sheet(g, f, n, [-1, 0, 1].map((k) => arch(u + k * 1.03 - 0.4, vs - 0.55, u + k * 1.03 + 0.4, vs - 0.1, 0.4, 5)), 0.14);
  for (const k of [-0.515, 0.515]) { slab(g, f, u + k - 0.1, v0, u + k + 0.1, vs - 0.6, 0.03, 0.22, 'tb'); } g.use(SHADE); for (let v = v0 + 2.2; v < vs - 1; v += 2.75) slab(g, f, u - r, v, u + r, v + 0.85, 0.03, 0.1, 'lr'); g.use(SMOOTH); slab(g, f, u - 2.15, v0 - 0.35, u + 2.15, v0, 0, 0.62); for (const s of [-1, 1]) slab(g, f, u + s * 1.6 - 0.16, v0 - 1, u + s * 1.6 + 0.16, v0 - 0.35, 0, 0.42, 't');
}
/** How far the cresting reaches in over the roof. The wing of the tower stands 30 cm inside the edge of the block beside it, and two faces in one place would flicker. */
const IN = 0.26;
/** Cornice, green cresting and a string course round the head of a block. */
function crown(g: Geo, hi: boolean, r: number[], y: number, string = 0): void {
  g.use(SMOOTH); if (hi) { sweep(g, r, true, [[0, y - 1.9], [0.1, y - 1.85], [0.1, y - 1.6], [0, y - 1.55]]); sweep(g, r, true, [[0, y - 0.55], [0.3, y - 0.3], [0.34, y - 0.05]]); } if (string) sweep(g, r, true, hi ? [[0, string - 0.35], [0.2, string - 0.2], [0.26, string], [0, string + 0.12]] : [[0, string - 0.4], [0.3, string - 0.1], [0, string + 0.2]]);
  g.use(COPPER); sweep(g, r, true, hi ? [[0.3, y - 0.08], [0.48, y], [0.48, y + 0.34], [0.2, y + 0.52], [-IN, y + 0.52], [-IN, y - 0.9]] : [[0, y - 0.5], [0.4, y], [0.2, y + 0.5], [-IN, y + 0.5]]);
}

const SLABS = [[-50.1, -30.6], [29.1, 48.8], [72.8, 92.7]] as const;
/** The middle of the front is as wide as the tower and its two end piers; eight great arches at the pitch of the tower's windows. */
const MID = 20.5, BAY = 3.87, PARAPET = 22.55, ARCHES = Array.from({ length: 8 }, (_, k) => MID + (k - 3.5) * BAY);
/** Column twisted like a rope, with its capital. */
function twist(g: Geo, f: Face, u: number, v0: number, v1: number): void {
  const c = f.p(u, 0, 0.1), n = 14, m = 8; g.surface(m, n, (a, t) => { const w = -a * Math.PI * 2, r = 0.2 + 0.035 * Math.sin(2 * w + t * 17); return [c[0] + Math.cos(w) * r, lerp(v0, v1 - 0.65, t), c[2] + Math.sin(w) * r]; });
  slab(g, f, u - 0.27, v0 - 0.02, u + 0.27, v0 + 0.22, 0, 0.36, 'b'); slab(g, f, u - 0.24, v1 - 0.65, u + 0.24, v1 - 0.2, 0, 0.32); slab(g, f, u - 0.34, v1 - 0.2, u + 0.34, v1, 0, 0.42);
}
/** Ballroom arcade over the entrance: twin windows under each arch, twisted columns between, a carved sill on corbels, the cornice and a parapet with shields. */
function arcade(g: Geo, hi: boolean, f: Face): void {
  const vs = 15.55, R = 1.6, sill = 11.5, u0 = ARCHES[0]! - BAY / 2, u1 = ARCHES[7]! + BAY / 2;
  if (!hi) { for (const c of ARCHES) { g.use(SHADE); sheet(g, f, arch(c - R, sill, c + R, vs, R, 5), [], 0.12); g.use(GL.warm); for (const s of [-0.78, 0.78]) sheet(g, f, arch(c + s - 0.6, sill + 0.2, c + s + 0.6, 15.25, 0.6, 2), [], 0.24); } g.use(SMOOTH); slab(g, f, u0 - 0.4, 10.35, u1 + 0.4, sill, 0, 0.9); slab(g, f, 0, POD, f.len, PARAPET, -0.45, 0, 'b'); g.use(COPPER); slab(g, f, 0, PARAPET, f.len, PARAPET + 0.25, -0.45, 0.06, 'b'); return; }
  const q = f.sub(0, f.len, 0, -0.32); for (const c of ARCHES) {
    const big = arch(c - R, sill, c + R, vs, R, 12), two = [-0.79, 0.79].map((s) => arch(c + s - 0.62, sill + 0.12, c + s + 0.62, 15.25, 0.62, 6)); g.use(SMOOTH); reveal(g, f, big, 0, -0.32); sheet(g, q, big, two);
    for (const w of two) { g.use(SMOOTH); reveal(g, q, w, 0, -0.4); g.use(GL.warm); sheet(g, q, w, [], -0.4); g.use(FRAME); for (let v = sill + 0.85; v < 15.4; v += 0.72) g.quad(q.p(w[0]![0], v - 0.04, -0.35), q.p(w[1]![0], v - 0.04, -0.35), q.p(w[1]![0], v + 0.04, -0.35), q.p(w[0]![0], v + 0.04, -0.35)); }
    g.use(SMOOTH); archivolt(g, f, c, vs, R, 0.3, 0.16, 12); g.cylinder(q.p(c, sill, 0.1), q.p(c, 14.9, 0.1), 0.1, 0.1, 6, false); slab(g, q, c - 0.17, 14.9, c + 0.17, 15.25, 0, 0.24); g.use(CARVED); g.ellipsoid(q.p(c, 16.25, 0.02), [0.3, 0.46, 0.16], 8, 6); for (const s of [-1, 1]) g.ellipsoid(q.p(c + s * 0.62, 16.12, 0), [0.2, 0.16, 0.07], 6, 4);
  }
  g.use(SMOOTH); for (let k = 0; k <= 8; k++) twist(g, f, u0 + k * BAY, sill, 15.5); g.use(COPPER); for (let k = 1; k < 8; k++) g.ellipsoid(f.p(u0 + k * BAY, 18.15, 0.1), [0.17, 0.27, 0.2], 7, 5);
  g.use(SMOOTH); slab(g, f, u0 - 0.4, 10.35, u1 + 0.4, 11.1, 0, 0.82); slab(g, f, u0 - 0.48, 11.1, u1 + 0.48, sill, 0, 0.95); slab(g, f, u0 - 0.46, 10.22, u1 + 0.46, 10.42, 0, 0.9); for (let k = 0; k <= 16; k++) { const u = u0 + (k * BAY) / 2; slab(g, f, u - 0.17, 9.75, u + 0.17, 10.24, 0, 0.7, 't'); slab(g, f, u - 0.15, 9.35, u + 0.15, 9.75, 0, 0.36, 't'); slab(g, f, u - 0.2, 18.75, u + 0.2, 19.25, 0, 0.34, 't'); }
  g.use(CARVED); for (let k = 0; k < 16; k++) { const u = u0 + ((k + 0.5) * BAY) / 2; g.quad(f.p(u - 0.7, 10.55, 0.835), f.p(u + 0.7, 10.55, 0.835), f.p(u + 0.7, 10.98, 0.835), f.p(u - 0.7, 10.98, 0.835)); }
  // parapet: fluted panels with shields between plain blocks, teeth of copper along the edge
  g.use(SMOOTH); slab(g, f, 0, POD, f.len, PARAPET, -0.45, 0, 'b'); g.quad(f.p(f.len, POD, -0.45), f.p(0, POD, -0.45), f.p(0, PARAPET, -0.45), f.p(f.len, PARAPET, -0.45)); for (let k = 0; k < 8; k++) { const c = MID + (k - 3.5) * 4.07; g.use(CARVED); g.quad(f.p(c - 1.45, 20.75, 0.03), f.p(c + 1.45, 20.75, 0.03), f.p(c + 1.45, 22.1, 0.03), f.p(c - 1.45, 22.1, 0.03)); g.use(SMOOTH); for (let i = 0; i < 12; i++) { const u = c - 1.33 + i * 0.242; g.quad(f.p(u - 0.07, 20.82, 0.07), f.p(u + 0.07, 20.82, 0.07), f.p(u + 0.07, 22.02, 0.07), f.p(u - 0.07, 22.02, 0.07)); } g.use(COPPER); g.ellipsoid(f.p(c, 21.42, 0.05), [0.36, 0.62, 0.17], 8, 6); }
  g.use(COPPER); slab(g, f, 0, PARAPET, f.len, PARAPET + 0.16, -0.5, 0.12); for (const s of [0, f.len - 3.9]) g.quad(f.p(s + 0.05, 21.9, 0.02), f.p(s + 3.85, 21.9, 0.02), f.p(s + 3.85, PARAPET, 0.02), f.p(s + 0.05, PARAPET, 0.02)); for (let u = 0.3; u < f.len; u += 0.46) { g.face3(f.p(u - 0.13, PARAPET + 0.16, 0.05), f.p(u + 0.13, PARAPET + 0.16, 0.05), f.p(u, PARAPET + 0.4, 0.05)); g.face3(f.p(u + 0.13, PARAPET + 0.16, 0.04), f.p(u - 0.13, PARAPET + 0.16, 0.04), f.p(u, PARAPET + 0.4, 0.04)); }
  for (const u of [1.95, f.len - 1.95]) { const d = (r: number): V2[] => [[u, 20 - r * 1.15], [u + r, 20], [u, 20 + r * 1.15], [u - r, 20]]; g.use(CARVED); sheet(g, f, d(0.62), [], 0.03); g.use(SMOOTH); sheet(g, f, d(0.62), [d(0.46)], 0.08); g.ellipsoid(f.p(u, 20, 0.02), [0.22, 0.26, 0.12], 7, 5); }
}
/** Front Street base between the pavement and the terrace at 20.6 m. */
function base(g: Geo, hi: boolean): void {
  const ends: [number, number, number][] = [[-52.1, -30.6, 26.95], [-30.6, -MID, 26.35], [-MID, MID, 26.95], [MID, 29.1, 26.35], [29.1, 48.8, 26.95], [48.8, 72.8, 26.35], [72.8, 92.7, 26.95]], TOPS = 20.2;
  ends.forEach(([x0, x1, z], i) => {
    const f = Face.from(x0, z, x1, z), len = x1 - x0, holes: { l: V2[]; g?: number; b?: number; d?: number }[] = [], aw: number[] = [], bal: [number, number, number][] = [], big: [number, number, number, number][] = [];
    if (i === 0 || i === 4 || i === 6) { const o = i === 0 ? 2 : 0, c = o + 9.85; holes.push({ l: rect(c - 0.95, 3.1, c + 0.95, 8.3), g: pane('royalYork') }, { l: arch(c - 1.05, 10.4, c + 1.05, 15.3, 1.05, hi ? 8 : 4), g: GL.warm, b: 2 }); big.push([c, 15.3, 1.05, 10.4]); aw.push(c); bal.push([c, 9.4, 3.1]); for (const u of [o + 3.4, o + 16.3]) holes.push({ l: rect(u - 0.7, 3.4, u + 0.7, 5.9) }, { l: rect(u - 0.7, 9.9, u + 0.7, 12.5) }, { l: rect(u - 0.7, 14.3, u + 0.7, 16.6) }); if (i !== 0) for (const u of [3.4, 9.85, 16.3]) holes.push({ l: rect(u - 0.55, 0.75, u + 0.55, 2.05) }); }
    else if (i === 2) { for (const c of [-5.1, 0, 5.1]) holes.push({ l: rect(DOOR + c - 1.75, 0.15, DOOR + c + 1.75, 4.3), g: pane('royalYorkDoors'), b: 0, d: 0.7 }); ARCHES.forEach((u, k) => { holes.push({ l: rect(u - 0.8, 6.3, u + 0.8, 8.5), g: pane('royalYork') }); if (k < 2 || k > 5) holes.push({ l: rect(u - 0.8, 2.9, u + 0.8, 5.2), g: pane('royalYork') }); }); for (const u of [1.95, len - 1.95]) { holes.push({ l: rect(u - 0.85, 3.1, u + 0.85, 8.3), g: pane('royalYork') }); aw.push(u); } }
    else { const n = i === 5 ? 5 : 3, p = len / n; for (let k = 0; k < n; k++) { const u = (k + 0.5) * p, mid = k > 0 && k < n - 1, w = Math.min(0.95, p * 0.3); holes.push({ l: rect(u - 0.5, 0.75, u + 0.5, 2.05) }, { l: rect(u - w, 3.1, u + w, 8.3), g: pane('royalYork') }, { l: rect(u - 0.55, 15.9, u + 0.55, 17.7) }); aw.push(u); if (mid) { holes.push({ l: arch(u - 0.75, 10.4, u + 0.75, 13.7, 0.75, hi ? 7 : 4), g: GL.warm }); big.push([u, 13.7, 0.75, 10.4]); bal.push([u, 9.4, 2.4]); } else holes.push({ l: rect(u - 0.6, 10.2, u + 0.6, 12.9) }); } }
    const cut = i === 2 && hi ? ARCHES.map((c) => arch(c - 1.6, 11.5, c + 1.6, 15.55, 1.6, 12)) : []; g.use(STONE); sheet(g, f, rect(0, 0.1, len, TOPS), hi ? [...holes.map((h) => h.l), ...cut] : []); for (const h of holes) { if (hi) win(g, hi, f, h.l, h.d ?? 0.4, h.g ?? GL.dim, h.b ?? 1); else if (h.l[0]![1] > 2.5) { g.use(h.g ?? GL.dim); sheet(g, f, h.l, [], 0.13); } }
    for (const u of aw) if (hi) awning(g, f, u, 6.1, 2.3); else { g.use(AWNING); g.quad(f.p(u - 1.15, 5.9, 1.25), f.p(u + 1.15, 5.9, 1.25), f.p(u + 1.15, 8.6, 0.1), f.p(u - 1.15, 8.6, 0.1)); } for (const [u, v, w] of bal) balcony(g, hi, f, u, v, w);
    if (hi) { g.use(SMOOTH); for (const [u, vs, r, v] of big) archivolt(g, f, u, vs, r, 0.38, 0.13, 8, v || vs, true); if (i !== 2) { slab(g, f, 0, 0.1, len, 0.62, 0, 0.12, 'b'); slab(g, f, 0, 2.55, len, 2.85, 0, 0.12); } else for (const [a, b] of [[0, DOOR - 7.2], [DOOR + 7.2, len]] as const) { slab(g, f, a, 0.1, b, 0.62, 0, 0.12, 'b'); slab(g, f, a, 2.35, b, 2.62, 0, 0.12); } if (i % 2 === 0 && i !== 2) slab(g, f, 0, 17.35, len, 17.62, 0, 0.14); if (i === 1 || i === 3 || i === 4) for (let u = 0.5; u < len; u += 1.05) slab(g, f, u - 0.14, 18.75, u + 0.14, 19.25, 0, 0.3, 't'); }
    if (i === 2) { // the arcade, the entrance canopy hung from rods, flags
      arcade(g, hi, f); const a0 = DOOR - 7.2, a1 = DOOR + 7.2; g.use(FRAME); slab(g, f, a0, 4.55, a1, 4.95, 0, 4.2); g.use(M.lampWarm); if (hi) for (let k = 0; k < 7; k++) for (const d of [1.4, 3]) { const p = f.p(a0 + 1.1 + k * 2.03, 4.535, d); g.quad([p[0] - 0.22, p[1], p[2] - 0.22], [p[0] + 0.22, p[1], p[2] - 0.22], [p[0] + 0.22, p[1], p[2] + 0.22], [p[0] - 0.22, p[1], p[2] + 0.22]); }
      if (hi) { g.use(L.brass); for (const u of [a0 + 0.5, DOOR - 2.55, DOOR + 2.55, a1 - 0.5]) { g.cylinder(f.p(u, 5.96, 0), f.p(u, 4.94, 3.7), 0.035, 0.035, 6, false); slab(g, f, u - 0.12, 5.8, u + 0.12, 6.12, 0, 0.07); } slab(g, f, a0, 4.48, a1, 4.56, 4.12, 4.24); slab(g, f, a0, 4.94, a1, 5, 4.12, 4.24); text(g, f, 'ROYAL YORK', DOOR, 4.62, 0.24, { center: true, d: 4.212, face: L.brass, weight: 0.17, track: 0.3 }); for (const c of [-5.1, 0, 5.1]) doors(g, f.sub(DOOR + c - 1.75, DOOR + c + 1.75, 0.15, -0.62), 0, 3.5, 2.7, 3, { frame: L.brass, glass: pane('royalYorkDoors'), pull: L.brass, lite: true }); g.use(L.brass); for (const c of [-5.1, 0, 5.1]) slab(g, f, DOOR + c - 1.75, 2.85, DOOR + c + 1.75, 3, -0.7, -0.55, 'lr');
        [-9.6, -3.2, 3.2, 9.6].forEach((o, k) => { const a = f.p(DOOR + o, 10.8, 0.85), up: V3 = [0, 0.72, 0.694], b: V3 = [a[0], a[1] + up[1] * 4.1, a[2] + up[2] * 4.1]; g.use(L.alu); g.cylinder(a, b, 0.05, 0.03, 6); g.use(L.brass); g.ellipsoid(b, [0.09, 0.09, 0.09], 6, 4); flag(g, [a[0] + 0.05, a[1] + up[1] * 2.45, a[2] + up[2] * 2.45], [1, 0], 1.5, k % 2 ? 'toronto' : 'canada', up, 0.42); }); }
    }
  });
  // short returns between the planes, cornice, balustrade, terrace edge
  const path = [-52.1, 25.4, -52.1, 26.95, -30.6, 26.95, -30.6, 26.35, -MID, 26.35, -MID, 26.95, MID, 26.95, MID, 26.35, 29.1, 26.35, 29.1, 26.95, 48.8, 26.95, 48.8, 26.35, 72.8, 26.35, 72.8, 26.95, 92.7, 26.95, 92.7, 25.4]; g.use(STONE); for (let i = 0; i + 3 < path.length; i += 2) if (path[i] === path[i + 2]) { const f = Face.from(path[i]!, path[i + 1]!, path[i + 2]!, path[i + 3]!); g.quad(f.p(0, 0.1), f.p(f.len, 0.1), f.p(f.len, TOPS), f.p(0, TOPS)); }
  g.use(SMOOTH); sweep(g, path, false, hi ? [[0, 19.2], [0.12, 19.28], [0.16, 19.6], [0.5, 19.8], [0.56, 20.1], [0, 20.25], [0, 20.6], [-0.9, 20.6]] : [[0, 19.4], [0.5, 19.8], [0, 20.3], [0, 20.6], [-0.9, 20.6]], 0, false);
  for (const [a, b, z] of [[-30.6, -MID, 26.2], [MID, 29.1, 26.2], [48.8, 72.8, 26.2]] as const) { const f = Face.from(a, z, b, z); g.use(SMOOTH); if (!hi) { slab(g, f, 0, 20.5, b - a, 21.75, -0.35, 0, 'b'); g.quad(f.p(b - a, 20.5, -0.35), f.p(0, 20.5, -0.35), f.p(0, 21.75, -0.35), f.p(b - a, 21.75, -0.35)); continue; } const n = Math.round((b - a) / 2.4); slab(g, f, 0, 21.5, b - a, 21.75, -0.4, 0.04); g.quad(f.p(b - a, 21.5, -0.4), f.p(0, 21.5, -0.4), f.p(0, 21.75, -0.4), f.p(b - a, 21.75, -0.4)); for (let i = 0; i <= n; i++) { const p = f.p((i / n) * (b - a - 0.5) + 0.25, 0, -0.18); g.box(p[0], 21.05, p[2], 0.5, 0.95, 0.42, 'yY'); if (i < n) for (let k = 1; k < 5; k++) { const q = f.p(((i + k / 5) / n) * (b - a - 0.5) + 0.25, 0, -0.18); g.box(q[0], 21.05, q[2], 0.15, 0.92, 0.15, 'yY'); } } }
  // the great flag on the terrace
  if (hi) { g.use(L.steelWhite); g.cylinder([0, POD - 0.1, 22.4], [0, 38, 22.4], 0.15, 0.08, 10, 'top'); g.use(L.brass); g.ellipsoid([0, 38.15, 22.4], [0.2, 0.2, 0.2], 8, 6); g.use(SMOOTH); g.box(0, POD + 0.25, 22.4, 1.1, 0.5, 1.1, 'y'); flag(g, [-0.12, 33.9, 22.4], [-1, 0], 3.1, 'canada', [0, 1, 0], 0.5); }
  // York Street side: tall arched windows of the ballroom floor
  const w = Face.from(-52.1, -32.4, -52.1, 25.4), up = Array.from({ length: 8 }, (_, i) => 4.6 + i * 6.95), hs = up.flatMap((u) => [arch(u - 1.5, 5.6, u + 1.5, 12, 1.5, hi ? 9 : 4), rect(u - 2.6, 15.8, u - 1.5, 17.6), rect(u + 1.5, 15.8, u + 2.6, 17.6), rect(u - 1.2, 0.9, u + 1.2, 3.2)]); g.use(STONE); sheet(g, w, rect(0, 0.1, w.len, POD), hi ? hs : []); hs.forEach((h, i) => { if (hi) win(g, hi, w, h, 0.45, i % 4 ? GL.dim : GL.warm, i % 4 ? 1 : 3); else if (i % 4 !== 3) { g.use(i % 4 ? GL.dim : GL.warm); sheet(g, w, h, [], 0.13); } }); g.use(SMOOTH); if (hi) { for (const u of up) archivolt(g, w, u, 12, 1.5, 0.42, 0.13, 9, 5.6, true); slab(g, w, 0, 4.1, w.len, 4.4, 0, 0.14); } sweep(g, [-52.1, -32.4, -52.1, 25.4], false, [[0, 19.2], [0.5, 19.8], [0, 20.25], [0, 20.6], [-2.2, 20.6]], 0, false); g.use(STONE); const nn = Face.from(-51, -32.4, -52.1, -32.4); g.quad(nn.p(0, 0.1), nn.p(1.1, 0.1), nn.p(1.1, POD), nn.p(0, POD));
}

/** Mullion cross of a dormer window. */
function slab2(g: Geo, V: (a: number, h: number, d: number) => V3, w: number): void { g.quad(V(-0.05, 0, 0.78), V(0.05, 0, 0.78), V(0.05, 2.1, 0.78), V(-0.05, 2.1, 0.78)); g.quad(V(-w, 1.3, 0.78), V(w, 1.3, 0.78), V(w, 1.4, 0.78), V(-w, 1.4, 0.78)); }
/** Everything above the wings: arcade storey, corbelled parapet, lantern, copper roof, chimney. */
function crownTower(g: Geo, hi: boolean): void {
  const r = ringRect(-15.4, -10.1, 15.5, 10.1), F = Face.ring(r), p = 30.9 / 8; // W S E N
  F.forEach((f, i) => {
    const front = i % 2 === 1, holes: V2[][] = []; if (front) { for (let k = 1; k < 7; k++) { const u = (k + 0.5) * p; if (i === 1) holes.push(arch(u - 1.3, 71, u + 1.3, 78.6, 1.3, hi ? 9 : 4)); holes.push(arch(u - 0.42, 83.2, u + 0.42, 84.9, 0.42, hi ? 5 : 2)); } for (const u of [0.5 * p, 7.5 * p]) for (const v of [70.2, 73.3, 76.4]) holes.push(rect(u - 0.62, v, u + 0.62, v + 1.8)); } else for (const u of [f.len * 0.32, f.len * 0.68]) holes.push(rect(u - 0.5, 83.4, u + 0.5, 85.2));
    g.use(STONE); sheet(g, f, rect(0, 69, f.len, 86.9), hi ? holes : []); for (const h of holes) if (hi) win(g, hi, f, h, h.length > 4 && h[1]![0] - h[0]![0] > 2 ? 0.75 : 0.35, GL.dim, h.length > 4 && h[1]![0] - h[0]![0] > 2 ? 2 : 0); else { g.use(GL.dim); sheet(g, f, h, [], 0.14); }
    if (hi && i === 1) { for (let k = 1; k < 7; k++) { const u = (k + 0.5) * p; g.use(SMOOTH); archivolt(g, f, u, 78.6, 1.3, 0.4, 0.22, 9, 78.6, true); balcony(g, hi, f, u, 70, 2.5, 0.7); g.use(SHADE); slab(g, f, u - 1.3, 74.2, u + 1.3, 75.2, -0.75, -0.62, 'lr'); g.use(SMOOTH); const n: V2[] = [[u - 1.3, 77.6], [u + 1.3, 77.6]]; for (let j = 0; j <= 9; j++) { const a = (j / 9) * Math.PI; n.push([u + Math.cos(a) * 1.3, 78.6 + Math.sin(a) * 1.3]); } sheet(g, f, n, [-1, 1].map((e) => arch(u + e * 0.62 - 0.44, 77.65, u + e * 0.62 + 0.44, 78.1, 0.44, 5)), -0.45); slab(g, f, u - 0.16, 71, u + 0.16, 77.6, -0.7, -0.45, 'tb'); } g.use(SMOOTH); for (let k = 1; k < 8; k++) { const q = f.p(k * p, 0, 0.16); g.cylinder([q[0], 69.2, q[2]], [q[0], 78.2, q[2]], 0.2, 0.18, 7); slab(g, f, k * p - 0.4, 78.2, k * p + 0.4, 78.65, 0, 0.42); } }
    // blind arcade between piers, green railing
    const n = front ? 5 : 3, q = f.len / n; g.use(STONE); sheet(g, f, rect(0, 86.9, f.len, TOP), [], 0.18); g.use(SHADE); for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) { const u = k * q + q * (0.2 + j * 0.2); sheet(g, f, arch(u - 0.4, 88.3, u + 0.4, 90.1, 0.4, hi ? 4 : 2), [], hi ? 0.2 : 0.32); } g.use(COPPER); const e = f.sub(0, f.len, 0, -0.25); g.quad(e.p(0.2, TOP, 0), e.p(f.len - 0.2, TOP, 0), e.p(f.len - 0.2, TOP + 1.05, 0), e.p(0.2, TOP + 1.05, 0)); g.quad(e.p(f.len - 0.2, TOP, -0.05), e.p(0.2, TOP, -0.05), e.p(0.2, TOP + 1.05, -0.05), e.p(f.len - 0.2, TOP + 1.05, -0.05));
    g.use(SMOOTH); for (let k = 0; k < n; k++) { const u = k * q, end = k === 0, w = end ? 0.75 : 0.42, t = f.p(end ? 0 : u, 0, end ? 0 : 0.2), h = end ? TOP + 2.2 : TOP + 1.5; g.box(t[0], (86.3 + h) / 2, t[2], w * 2, h - 86.3, end ? w * 2 : 0.9, ''); g.lathe(t[0], t[2], [[w * 0.95, h], [w * 0.55, h + 0.55], [w * 0.7, h + 0.8], [0.02, h + 1.7]], hi ? 6 : 4); }
  });
  g.use(SMOOTH); sweep(g, r, true, hi ? [[0, 86.3], [0.2, 86.5], [0.42, 86.75], [0.42, 87], [0.18, 87.2]] : [[0, 86.3], [0.45, 86.8], [0.18, 87.2]]); sweep(g, r, true, hi ? [[0.18, 91.2], [0.36, 91.35], [0.42, 91.7], [0.18, TOP], [-0.6, TOP], [-0.6, 91]] : [[0.18, 91.3], [0.42, 91.7], [-0.6, TOP], [-0.6, 91]]); sweep(g, r, true, [[0, 68.7], [0.3, 69], [0, 69.25]]); g.use(M.concreteDark); g.cap(r, 91.1);
  const lr = ringRect(-12.4, -7.1, 12.4, 7.1); Face.ring(lr).forEach((f, i) => { const n = i % 2 ? 9 : 5, q = f.len / n, hs = Array.from({ length: n }, (_, k) => arch((k + 0.5) * q - 0.55, 92.6, (k + 0.5) * q + 0.55, 96, 0.55, hi ? 5 : 2)); g.use(STONE); sheet(g, f, rect(0, 91.1, f.len, EAVE), hi ? hs : []); for (const h of hs) { if (hi) { g.use(SMOOTH); reveal(g, f, h, 0, -0.5); } g.use(SHADE); sheet(g, f, h, [], hi ? -0.5 : 0.13); } if (hi) { g.use(SMOOTH); for (let k = 0; k <= n; k += 2) { const u = Math.min(f.len - 0.3, Math.max(0.3, k * q)); slab(g, f, u - 0.35, 91.1, u + 0.35, 97.4, 0, 0.55, 'b'); const t = f.p(u, 0, 0.28); g.lathe(t[0], t[2], [[0.36, 97.4], [0.02, 98.9]], 4); } } });
  // roof
  const e = 0.75, x = 12.4 + e, z = 7.1 + e, rx = 6.4, A: V3[] = [[-x, EAVE, z], [x, EAVE, z], [x, EAVE, -z], [-x, EAVE, -z]], R0: V3 = [-rx, RIDGE, 0], R1: V3 = [rx, RIDGE, 0]; g.use(COPPER); sweep(g, ringRect(-12.4, -7.1, 12.4, 7.1), true, [[0, EAVE - 0.5], [e, EAVE - 0.18], [e, EAVE]]); g.quad(A[0]!, A[1]!, R1, R0); g.face3(A[1]!, A[2]!, R1); g.quad(A[2]!, A[3]!, R0, R1); g.face3(A[3]!, A[0]!, R0);
  const slope = (s: number) => (px: number, y: number, up = 0): V3 => { const t = (y - EAVE) / (RIDGE - EAVE); return [px, y + up * 0.5, s * (z * (1 - t) + up * 0.85)]; };
  for (const s of [-1, 1]) { const P = slope(s); g.use(SEAM); if (hi) for (let i = 1; i < 24; i++) { const px = lerp(-x, x, i / 24), a = Math.max(0, (Math.abs(px) - rx) / (x - rx)), y1 = lerp(RIDGE, EAVE, a), w = 0.05, B = (o: number, y: number) => P(px + o * s, y, 0.05); g.quad(B(-w, EAVE), B(w, EAVE), B(w, y1), B(-w, y1)); }
  }
  // dormers with pointed hoods: two on each long slope, one on each end
  for (const [nx, nz, off] of [[0, 1, -4.7], [0, 1, 4.7], [0, -1, -4.7], [0, -1, 4.7], [1, 0, 0], [-1, 0, 0]] as const) {
    const ye = 100.9, t = (ye - EAVE) / (RIDGE - EAVE), run = nx ? lerp(x, rx, t) : z * (1 - t), k = nx ? (x - rx) / (RIDGE - EAVE) : z / (RIDGE - EAVE), V = (a: number, h: number, d: number): V3 => [nx * (run + d) + (nx ? 0 : off + a * nz), ye + h, nz * (run + d) - nx * a], w = 0.85, h = 2.1, o = 1.12, up = 2.5;
    g.use(GL.dark); g.quad(V(-w, 0, 0.75), V(w, 0, 0.75), V(w, h, 0.75), V(-w, h, 0.75)); g.use(COPPER); g.quad(V(w, -0.6, 0.72), V(w, -0.6, -2), V(w, h, -2), V(w, h, 0.72)); g.quad(V(-w, -0.6, -2), V(-w, -0.6, 0.72), V(-w, h, 0.72), V(-w, h, -2)); g.quad(V(-w, -1, 0.72), V(w, -1, 0.72), V(w, 0, 0.75), V(-w, 0, 0.75));
    const T0 = V(0, h + up, 0.1), T1 = V(0, h + up, -(h + up) * k - 0.4), e0 = 1.05; g.face3(V(-o, h, e0), V(o, h, e0), T0); g.quad(V(o, h, e0), V(o, h, -2.6), T1, T0); g.quad(V(-o, h, -2.6), V(-o, h, e0), T0, T1); g.quad(V(o, h, e0), V(-o, h, e0), V(-o, h, -1.4), V(o, h, -1.4)); if (hi) { g.use(SEAM); slab2(g, V, w); g.use(COPPER); const q = V(0, h + up, 0); g.lathe(q[0], q[2], [[0.07, q[1] - 0.05], [0.09, q[1] + 0.25], [0.01, q[1] + 1.1]], 4); }
  }
  for (const s of [-1, 1]) { g.use(SEAM); if (hi) for (let i = 1; i < 12; i++) { const pz = lerp(-z, z, i / 12), t = 1 - Math.abs(pz) / z, w = 0.05; const B = (o: number, k: number): V3 => [s * (lerp(x, rx, k) + 0.05), EAVE + (RIDGE - EAVE) * k + 0.03, pz - o * s]; g.quad(B(-w, 0), B(w, 0), B(w, t), B(-w, t)); } }
  if (hi) { g.use(SEAM); for (const [a, b] of [[A[0]!, R0], [A[1]!, R1], [A[2]!, R1], [A[3]!, R0], [R0, R1]] as const) beam(g, a, b, 0.28, 0.2, [0, 1, 0], false); g.use(COPPER); for (const k of [-1, 1]) g.lathe(k * rx, 0, [[0.2, RIDGE], [0.24, RIDGE + 0.5], [0.06, RIDGE + 0.9], [0.02, RIDGE + 2.4]], 6); for (let i = 0; i < 20; i++) { const a = lerp(-rx, rx, i / 20), b = lerp(-rx, rx, (i + 1) / 20), m = (a + b) / 2; g.face3([a, RIDGE + 0.05, 0.02], [b, RIDGE + 0.05, 0.02], [m, RIDGE + 1.05, 0.02]); g.face3([b, RIDGE + 0.05, -0.02], [a, RIDGE + 0.05, -0.02], [m, RIDGE + 1.05, -0.02]); } }
  const c = ringRect(-1.4, -1.4, 2.4, 2.1); g.use(STONE); g.extrude(c, 104, 116.2, { top: false }); g.use(SMOOTH); sweep(g, c, true, [[0, 114.5], [0.13, 114.7], [0.17, 114.95], [0.17, 116.2], [0.05, 116.6], [-0.35, 116.6]]); g.use(SHADE); g.cap(c, 116.4); if (hi) for (const f of Face.ring(c)) { g.use(SHADE); const n = f.len > 3.5 ? 4 : 3; for (let i = 0; i < n; i++) { const u = ((i + 0.5) * f.len) / n; sheet(g, f, arch(u - 0.24, 107, u + 0.24, 113.6, 0.24, 3), [], 0.02); } }
  // roof sign on an open scaffold that stands on the roof behind the parapet: the firm's name as if written by hand over the hotel's in Roman capitals
  const sg = Face.from(-13, 9.2, 13, 9.2), look = { face: L.letterWhite, side: L.panelGrey, depth: hi ? 0.18 : 0, d: 0.1, tol: hi ? 0.012 : 0.05 }; letters(g, sg, 'roman', 'ROYAL YORK', 13, 93.25, 3, { ...look, center: true, sx: 0.8 }); letters(g, sg, 'script', 'F', 1.6, 97, 6.2, look); letters(g, sg, 'script', 'airmont', 5.1, 97, 4.5, look);
  g.use(L.alu); for (const y of [93.1, 96.5, 98.4, 100.8]) beam(g, [-11.8, y, 9.1], [11.8, y, 9.1], 0.09, 0.09, [0, 1, 0], false); for (let i = 0; i <= (hi ? 10 : 4); i++) { const px = lerp(-11.8, 11.8, i / (hi ? 10 : 4)), top = px < -7 ? 102.4 : 101; beam(g, [px, 91.1, 9], [px, top, 9], 0.11, 0.11, [0, 0, 1], false); if (hi) { beam(g, [px, 98.4, 8.95], [px, 91.2, 7.6], 0.09, 0.09, [1, 0, 0], false); beam(g, [px, 94.8, 8.95], [px, 91.2, 8.3], 0.07, 0.07, [1, 0, 0], false); } }
}
/** What breaks the long rows of windows: a string course low on the tower, six arched windows between carved squares under a green railing, and one such window with a small balcony on each wing. */
function belt(g: Geo, hi: boolean): void {
  const p = 30.9 / 8, f = Face.from(-15.4, 10.1, 15.5, 10.1), one = (q: Face, u: number, v: number): void => { g.use(GL.dim); sheet(g, q, arch(u - 0.675, v - 0.02, u + 0.675, v, 0.675, 6), [], 0.03); g.use(SMOOTH); archivolt(g, q, u, v, 0.675, 0.24, 0.13, 8); }, rail = (q: Face, a: number, b: number, v: number): void => { g.use(SMOOTH); slab(g, q, a, v, b, v + 0.22, 0, 0.6); g.use(COPPER); slab(g, q, a, v + 0.92, b, v + 1.02, 0.46, 0.56); for (let i = 0, n = Math.round((b - a) / 0.42); i <= n; i++) { const u = lerp(a + 0.05, b - 0.05, i / n); slab(g, q, u - 0.035, v + 0.22, u + 0.035, v + 0.92, 0.48, 0.54, 'tb'); } };
  g.use(SMOOTH); sweep(g, [-30.6, 8.4, -15.4, 8.4, -15.4, 10.1, 15.5, 10.1, 15.5, 8.4, 29.4, 8.4], false, hi ? [[0, 38.15], [0.2, 38.3], [0.28, 38.55], [0, 38.7]] : [[0, 38.1], [0.28, 38.5], [0, 38.7]], 0, false); if (!hi) return;
  for (let k = 1; k < 7; k++) one(f, (k + 0.5) * p, 43.72); for (let k = 1; k < 8; k++) { const u = k * p; g.use(SMOOTH); slab(g, f, u - 0.56, 42.3, u + 0.56, 43.42, 0, 0.07); g.use(CARVED); g.quad(f.p(u - 0.42, 42.44, 0.085), f.p(u + 0.42, 42.44, 0.085), f.p(u + 0.42, 43.28, 0.085), f.p(u - 0.42, 43.28, 0.085)); } rail(f, p * 0.94, p * 7.06, 44.36);
  for (const [q, u] of [[Face.from(-30.6, 8.4, -15.4, 8.4), 5.7], [Face.from(15.5, 8.4, 29.4, 8.4), 8.69]] as const) { one(q, u, 43.9); rail(q, u - 1.5, u + 1.5, 44.56); }
}

const WALL: [number, number, number] = [197, 183, 159], TRIM: [number, number, number] = [84, 82, 74], hotel = (r: number[], y0: number, y1: number, seed: number, o: Partial<BuildingRec> = {}): BuildingRec => rec(world(r), y0, y1, FacadeStyle.LimestoneClassic, { wall: WALL, trim: TRIM, glass: [58, 66, 70], floorH: 3.08, bayW: 3.87, use: 2, seed, ...o });
function build(hi: boolean): Geo {
  const g = new Geo(); base(g, hi); belt(g, hi); crownTower(g, hi);
  for (const [a, b] of SLABS) { crown(g, hi, ringRect(a, -32.3, b, 26.95), SLABTOP, 42.9); group(g, hi, Face.from(a, 26.95, b, 26.95), 9.85, 45.4, 54.2); }
  for (const [a, b] of [[-50.1, -35.4], [34, 48.8], [73, 92.7]] as const) { const r = ringRect(a, -20.2, b, 15); g.use(STONE); g.extrude(r, SLABTOP - 0.9, 60.2, { topMat: M.concreteDark }); g.use(COPPER); sweep(g, r, true, [[0, 59.7], [0.25, 60], [0.25, 60.3], [-0.3, 60.3]]); }
  crown(g, hi, ringRect(48.8, -8.5, 72.8, 8.3), 60.2);
  const e = Face.from(92.7, 26.95, 92.7, -32.3), w = Face.from(-50.1, -32.3, -50.1, 26.95), q = 58.15 / 15; for (const k of [1, 5, 7, 9, 13]) { const v = k > 2 && k < 12 ? 42.3 : 45.4; group(g, hi, e, 1.1 + (k + 0.5) * q, v, v + 8.8); group(g, hi, w, (k + 0.5) * q, v, v + 8.8); }
  group(g, hi, Face.from(-30.6, 26.95, -30.6, -32.3), 1.1 + 2.5 * q, 45.4, 54.2); group(g, hi, Face.from(72.8, -32.3, 72.8, 26.95), 12.5 * q, 45.4, 54.2); group(g, hi, Face.from(29.1, -32.3, 29.1, 26.95), 12.5 * q, 45.4, 54.2); group(g, hi, Face.from(48.8, 26.95, 48.8, -32.3), 1.1 + 2.5 * q, 45.4, 54.2);
  for (const [r, f] of [[ringRect(-30.6, -8.4, -15.4, 8.4), [[Face.from(-30.6, 8.4, -15.4, 8.4), 5.7], [Face.from(-30.6, -8.4, -30.6, 8.4), 8.4]]], [ringRect(15.5, -8.4, 29.4, 8.4), [[Face.from(15.5, 8.4, 29.4, 8.4), 8.69], [Face.from(29.4, 8.4, 29.4, -8.4), 8.4]]], [ringRect(-9, -32.4, 9.3, -10.1), [[Face.from(9.3, -32.4, -9, -32.4), 9.15]]]] as [number[], [Face, number][]][]) { crown(g, hi, r, WINGTOP, 69); for (const [k, u] of f) group(g, hi, k, u, 70.6, 79); }
  return clean(g);
}

export const royalYork: LandmarkDef = {
  id: 'royal-york', name: 'Fairmont Royal York',
  blurb: 'When it opened across from the station in 1929 it was the tallest building in the British Empire, with a radio in every room.',
  x: OX, z: OZ, yaw: YAW, clear: [world([-53, -33.5, -53, 28.5, 94, 28.5, 94, -33.5])], view: lookFrom(-60, 163, -95, 125),
  build() {
    const warm: [number, number, number] = [1, 0.8, 0.55], lights: PropLight[] = [-4, 2.4].map((x) => ({ pos: [x, 4.4, 28.9], color: warm, intensity: 26, range: 13, dir: [0, -1, 0], cone: 1.35 })); for (const x of [-9, 0, 9]) lights.push({ pos: [x, 93, 13], color: warm, intensity: 70, range: 26, dir: [0, 0.8, -0.6], cone: 1 });
    const buildings: BuildingRec[] = [hotel(ringRect(-51.2, -32.4, 92.7, 25.6), 0, POD - 0.05, 3, { floorH: 4, groundH: 4.5, bayW: 3.9 })];
    SLABS.forEach(([a, b], i) => { buildings.push(hotel(ringRect(a, -32.3, b, 25.85), POD - 0.05, SLABTOP, 11 + i), hotel(ringRect(a, 25.85, b, 26.95), POD - 0.05, SLABTOP, 21 + i, { bayW: 6.5 })); });
    buildings.push(hotel(ringRect(48.3, -8.5, 73.3, 8.3), POD - 0.05, 60.2, 31), hotel(ringRect(-15.4, -10.1, 15.5, 10.1), POD - 0.05, 69, 41), hotel(ringRect(-30.6, -8.4, -15.4, 8.4), POD - 0.05, WINGTOP, 42, { bayW: 3.8 }), hotel(ringRect(15.5, -8.4, 29.4, 8.4), POD - 0.05, WINGTOP, 43, { bayW: 3.5 }), hotel(ringRect(-9, -32.4, 9.3, -10.1), POD - 0.05, WINGTOP, 44));
    return { geo: build(true), far: build(false), buildings, lights, solid: [world([-52.1, -32.4, -52.1, 26.95, 92.7, 26.95, 92.7, -32.4])] };
  },
};
