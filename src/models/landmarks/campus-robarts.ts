/**
 * Robarts Library (1973), "Fort Book": a triangle of poured concrete with a beak over every corner, on two low wings, the Thomas Fisher library with its tower to
 * the south-east and the Bissell building to the north-east, and since 2022 the glass house of Robarts Common along Huron Street. The model stands with its origin in the
 * middle of the triangle, the axes those of the map.
 */
import { Geo, m4, rng, type M4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { Face, ccw, doors, lookFrom, rect, reveal, ringOffset, sheet, shift, skirt, sweep, wall } from './kit.ts';
import { GL, L, litGlass } from './mats.ts';
import { BEAM, ROB, ROOF_SIDE, TOP, curtain, seams, side, tip } from './campus-robarts-side.ts';
import { pane } from './panes.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from './types.ts';

const X = -553.9, Z = 333.43;
const PANEL = defineMaterial('robarts.common.panel', { color: [0.47, 0.46, 0.455], rough: 0.5, metal: 0.3 }), CLEAR = defineMaterial('robarts.common.glass', { color: [0.3, 0.38, 0.37], rough: 0.04, glass: true, noSnow: true, emissive: [1, 0.9, 0.74], emit: 0.75, channel: 11 });
const CEILING = defineMaterial('robarts.common.ceiling', { color: [0.84, 0.84, 0.82], rough: 0.8, noSnow: true, emissive: [1, 0.92, 0.8], emit: 0.55, channel: 11 }), CARPET = defineMaterial('robarts.common.floor', { color: [0.4, 0.41, 0.42], rough: 0.95, noSnow: true }), CREAM = defineMaterial('robarts.common.cream', { color: [0.82, 0.76, 0.6], rough: 0.7, noSnow: true });
/** The front of the Common: large panes, pale green, thin dark joints. */ const HANG = pane({ size: [2.4, 4.36], joint: [0.03, 0.035], metal: [0.2, 0.22, 0.22], tint: [0.84, 0.95, 0.93], mirror: 0.13, clear: 0.86, tilt: 0.0016, bulge: 0.0012 });
/** Outward directions of the three sides: west, south-east, north-east; as turns of a model that looks south. */
const TURNS = [180.35, 60.35, -59.65].map((a) => { const r = (a * Math.PI) / 180; return Math.atan2(Math.cos(r), Math.sin(r)); });
const world = (t: number, p: readonly V2[]): number[] => p.flatMap(([x, z]) => [x * Math.cos(t) + z * Math.sin(t), -x * Math.sin(t) + z * Math.cos(t)]);
/** A line on the ground that goes once round the building. */
const round = (p: readonly V2[]): number[] => [...TURNS].sort((a, b) => a - b).flatMap((t) => world(t, p));

// ---- the wings, in metres from the middle of the triangle, as in OpenStreetMap
const FISHER = ccw([48.1, 42.5, 39.6, 37.6, 37.4, 38.9, 36, 40.2, 30.3, 44.4, 24, 45, 20, 50, 14, 51.9, 11.8, 53.2, 11.6, 63, 20.2, 68, 30.6, 62.4, 37.7, 58.4, 48, 52.4]);
const FISHER_BASE = ringOffset(FISHER, -1.4);
const STAIRS = [ccw([26, 42.1, 26.3, 38.9, 28.2, 37.7, 31.8, 39.8, 35.4, 37.7, 37.4, 38.9, 37.1, 40.9, 30.3, 44.8]), ccw([22.9, 43.7, 23, 49, 15.9, 53, 14, 51.9, 14.1, 49.8, 17.7, 47.7, 18, 43.7, 20, 42.6])];
const TOWER = ccw([37.7, 58.4, 37.5, 62.5, 33.9, 64.3, 30.6, 62.4, 30.6, 60, 31.5, 59.3, 31.5, 58.3, 33.9, 56.9, 35.1, 57.5, 36.2, 56.9]);
const BISSELL = ccw([12.2, -68.1, 21.2, -75.1, 24.2, -76.7, 30.3, -78.6, 52.6, -65.6, 53.9, -59.3, 53.8, -55.7, 52.5, -54.9, 52.5, -43.9, 43.9, -40, 35.4, -45.1, 27.2, -39.9, 20.5, -44, 20.3, -53.8, 12, -58.2]);
const LINKS = [ccw([27.3, -39.8, 27.3, -19.5, 24.6, -21, 2.1, -34.3, 18.3, -42.8, 20.5, -44]), ccw([26.7, 19, 26.6, 38.4, 26.3, 38.9, 20, 42.6, 18, 41.6, 2.9, 32.7, 24.6, 20.2])];

const ringWalls = (g: Geo, r: number[], y0: number, y1: number): Geo => curtain(g, [...r, r[0]!, r[1]!], y0, y1);
const block = (g: Geo, r: number[], y0: number, y1: number, lines?: Geo): void => { ringWalls(g.use(ROB.concrete), r, y0, y1); g.cap(r, y1); if (lines) seams(lines, [...r, r[0]!, r[1]!], y0, y1); };
/** A flat roof behind its edge. */
const flatRoof = (g: Geo, r: number[], y: number, hi: boolean): void => { if (!hi) { g.use(M.concrete).cap(r, y); return; } sweep(g.use(ROB.concrete), r, true, [[0, y], [-0.45, y], [-0.45, y - 0.6]]); g.use(M.concreteDark).cap(ringOffset(r, -0.45), y - 0.6); };

/** A storey that hangs over: slope, ribbed panels with upright slots, edge of the roof. */
function overhang(g: Geo, hi: boolean, r: number[], y: readonly [number, number, number, number, number], out: number, slots: number): void {
  const low = ringOffset(r, -out); skirt(g.use(ROB.smooth), low, y[0], r, y[1]); ringWalls(g, r, y[1], y[2]); ringWalls(g, r, y[3], y[4]); flatRoof(g, r, y[4], hi);
  for (const f of Face.ring(r)) {
    const n = f.len > 6.5 ? slots : 0, holes: V2[][] = []; if (hi) for (let i = 0; i < n; i++) for (const o of [-0.72, 0.38]) { const u = (f.len * (i + 0.5)) / n + o; holes.push(rect(u, y[2], u + 0.34, y[3])); }
    g.use(ROB.ribs); sheet(g, f, rect(0, y[2], f.len, y[3]), holes, 0); for (const h of holes) reveal(g, f, h, 0, -0.22); g.use(GL.dark); for (const h of holes) sheet(g, f, h, [], -0.22);
  }
}

function fisher(g: Geo, hi: boolean, lines?: Geo): void {
  ringWalls(g.use(ROB.smooth), FISHER_BASE, 0, 14); overhang(g, hi, FISHER, [13.9, 16, 16.7, 21.7, 23.4], 1.35, 3);
  for (const r of STAIRS) block(g, r, 0, 28.3, lines);
  // the tower: a banded shaft with a slot in it, on top a head that looks out over the street
  block(g, TOWER, 0, 31, lines); const head: V2[] = [[30.6, 60], [30.6, 62.6], [35.5, 65.4], [37.5, 64.3], [37.8, 58.4], [36.2, 56.9], [33.9, 56.7]], r = ccw(head.flatMap((p) => p)), yt = (x: number, z: number): number => 38.5 - 0.17 * Math.max(0, (x - 33) * 0.7 + (z - 58) * 0.7), yb = (x: number, z: number): number => 30.9 + 0.42 * Math.max(0, z - 62) + 0.2 * Math.max(0, x - 36.5);
  g.use(ROB.concrete); for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, a = [r[i]!, r[i + 1]!] as const, b = [r[j]!, r[j + 1]!] as const; g.quad([a[0], yb(...a), a[1]], [b[0], yb(...b), b[1]], [b[0], yt(...b), b[1]], [a[0], yt(...a), a[1]]); } g.cap(r, yt); g.use(ROB.soffit).cap(r, yb, false);
  if (hi) { const f = Face.from(33.9, 64.3, 37.5, 62.5); g.use(GL.dark); sheet(g, f, rect(1.1, 16, 1.75, 30.6), [], 0.02); if (lines) seams(lines, [...r, r[0]!, r[1]!], 33.6, 37); }
  if (lines) { lines.use(ROB.seam); for (const y of [2.4, 6.2, 10]) sweep(lines, FISHER_BASE, true, [[0.012, -0.018], [0.012, 0.018]], y); for (const f of Face.ring(FISHER_BASE)) for (let u = 2.2; u < f.len - 1; u += 2.2) lines.quad(f.p(u, 0.2, 0.012), f.p(u + 0.03, 0.2, 0.012), f.p(u + 0.03, 13.9, 0.012), f.p(u, 13.9, 0.012)); }
}

function bissell(g: Geo, hi: boolean, lines?: Geo): void {
  const base = ringOffset(BISSELL, -1.2), rnd = rng(140); ringWalls(g.use(ROB.concrete), base, 0, 13.2); if (lines) seams(lines, [...base, base[0]!, base[1]!], 0, 13.2);
  overhang(g, hi, BISSELL, [13.1, 14.7, 15.3, 18.9, 20.4], 1.2, 4);
  for (const f of Face.ring(base)) if (f.len > 7) for (let i = 0, n = Math.floor(f.len / 3.4); i < n; i++) { const u = (f.len * (i + 0.5)) / n; g.use(litGlass(rnd())); sheet(g, f, rect(u - 0.55, 1.2, u + 0.55, 5.4), [], 0.03); g.use(litGlass(rnd())); sheet(g, f, rect(u - 0.55, 7, u + 0.55, 12), [], 0.03); }
  for (const r of [ccw([20.5, -44, 20.3, -54.9, 24.8, -57.2, 35.9, -50.3, 36.2, -45.5, 27.2, -39.9]), ccw([49.1, -58.2, 49.2, -56.7, 52.5, -54.9, 53.8, -55.7, 53.9, -59.3, 52.6, -60]), ccw([21.3, -73.3, 24.2, -71.5, 25.6, -72.3, 25.3, -75.8, 24.2, -76.7, 21.2, -75.1])]) block(g, r, 0, 25.4, lines);
}

/** The low halls between the library and its two wings: a band of glass over a band of concrete. */
function link(g: Geo, hi: boolean, r: number[], lines?: Geo): void {
  const rnd = rng(Math.round(r[1]! * 3) + 900), low = ringOffset(r, -0.9);
  ringWalls(g.use(ROB.concrete), low, 0, 12); if (lines) seams(lines, [...low, low[0]!, low[1]!], 0, 12); sweep(g, r, true, [[-1, 12], [0, 12], [0, 13.9], [-0.35, 13.9]]); sweep(g, r, true, [[-0.35, 17.8], [0, 17.8], [0, 19.3]]); flatRoof(g, r, 19.3, hi);
  for (const f of Face.ring(ringOffset(r, -0.35))) { const n = hi ? Math.max(1, Math.round(f.len / 1.8)) : 1; for (let i = 0; i < n; i++) { const a = (f.len * i) / n, b = (f.len * (i + 1)) / n; g.use(litGlass(rnd())); sheet(g, f, rect(a, 13.9, b, 17.8)); if (hi) wall(g, f, a - 0.05, 13.9, a + 0.05, 17.8, [], L.frameDark, 0.06); } }
  for (const f of Face.ring(low)) if (f.len > 7) for (let i = 0, n = Math.floor(f.len / 4); i < n; i++) { const u = (f.len * (i + 0.5)) / n; g.use(litGlass(rnd())); sheet(g, f, rect(u - 0.6, 4.6, u + 0.6, 11.2), [], 0.03); }
}

/** Robarts Common: four floors of glass that lean out over a set-back ground floor, a fold down the north-west corner, dark panels towards the old building. */
function common(g: Geo, hi: boolean, panes?: Geo): void {
  const Y0 = 4.75, Y1 = 22.2, floor = [4.75, 9.05, 13.35, 17.65, 22.2], bot: V2[] = [[-40.3, -29.2], [-55, -33], [-56.2, -30.9], [-56.4, 34.4], [-54.6, 36.65], [-43.6, 37.2]], top: V2[] = [[-40.3, -29.2], [-51.6, -32.2], [-58.7, -23.7], [-57.7, 33.6], [-52.4, 36.75], [-43.6, 37.2]];
  const at = (i: number, t: number): V2 => [bot[i]![0] + (top[i]![0] - bot[i]![0]) * t, bot[i]![1] + (top[i]![1] - bot[i]![1]) * t], T = (y: number): number => (y - Y0) / (Y1 - Y0), P = (i: number, y: number): V3 => { const p = at(i, T(y)); return [p[0], y, p[1]]; };
  const inner: number[] = [-40.3, -29.2, ...bot.slice(1).flatMap((p) => p), -31.4, 33, -30.7, 17.6, -30.4, -16.4, -30.4, -19.4], cols = [6, 3, 26, 2, 4], pan = [[-43.6, 37.2], [-31.4, 33], [-30.7, 17.6], [-30.4, -16.4], [-30.4, -19.4], [-40.3, -29.2]].flat();
  for (let i = 0; i < 5; i++) if (panes) { const n = cols[i]!; panes.use(HANG).quad(P(i, Y0), P(i + 1, Y0), P(i + 1, Y1), P(i, Y1), [[0, 0], [n, 0], [n, 4], [0, 4]]); } else g.use(CLEAR).quad(P(i, Y0), P(i + 1, Y0), P(i + 1, Y1), P(i, Y1));
  if (hi) { // the floors behind the glass: white edges, lit ceilings, low cream walls round the wells, the solid middle
    const ring = (y: number, d: number): number[] => ringOffset(ccw(bot.flatMap((_, i) => at(i, T(y)))), -d);
    floor.forEach((y, k) => { const r = ring(y, 0.16); if (k) g.use(CEILING).cap(r, y - 0.5, false); if (k < 4) { g.use(CARPET).cap(r, y + 0.02); sweep(g.use(L.panelWhite), r, true, [...(k ? [[0, y - 0.5]] : [[0.15, y], [0.15, y + 0.03], [0, y + 0.03]]) as [number, number][], [0, y + 0.55], [-0.08, y + 0.55], [-0.08, y]]); ringWalls(g.use(CREAM), ringOffset(r, -2.7), y, y + 1.25); g.cap(ringOffset(r, -2.7), y + 1.25); } else ringWalls(g.use(L.panelWhite), r, y - 0.5, y); });
    sweep(g.use(CREAM), [-40.31, -29.2, -43.61, 37.2], false, [[0, Y0], [0, Y1]], 0, false); ringWalls(g.use(CREAM), ccw([-50.5, -21, -51.5, 28.5, -41, 28.5, -41, -21]), Y0, Y1); g.use(L.steelWhite); for (const [i, u] of [[0, 0.3], [0, 0.75], [4, 0.3], [4, 0.7], ...[0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92].map((q) => [2, q])] as [number, number][]) { const q = (y: number): V3 => { const a = P(i, y), b = P(i + 1, y), l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [a[0] + (b[0] - a[0]) * u + ((b[2] - a[2]) / l) * 0.8, y, a[2] + (b[2] - a[2]) * u - ((b[0] - a[0]) / l) * 0.8]; }; g.cylinder(q(Y0), q(Y1 - 0.5), 0.16, 0.16, 8, false); }
  }
  const r = ccw(top.flatMap((p) => p).concat([-31.4, 33, -30.7, 17.6, -30.4, -16.4, -30.4, -19.4])); sweep(g.use(PANEL), top.flatMap((p) => p), false, [[-0.2, Y1], [0.12, Y1], [0.12, Y1 + 0.45], [-0.3, Y1 + 0.45]], 0, false); g.use(M.concrete).cap(r, Y1 + 0.3); g.use(PANEL).cap(ccw(inner), Y0, false);
  curtain(g.use(PANEL), pan, 0, Y1 + 0.45); const pent = ccw([-51.6, -14, -53, 33.6, -38, 33.6, -38, -14]); ringWalls(g, pent, Y1 + 0.3, 26.6); g.cap(pent, 26.6);
  // ground floor, a step behind: glass towards the street and the court, doors to the north
  const g0: V2[] = [[-39.5, -27.6], [-52.6, -31], [-54.3, -28.5], [-54.8, 32.2], [-53.2, 34.8], [-43.6, 35.4]]; for (let i = 0; i < 5; i++) { const f = Face.from(...g0[i]!, ...g0[i + 1]!), n = Math.max(1, Math.round(f.len / 2.6)); for (let k = 0; k < (hi ? n : 1); k++) { const a = hi ? (f.len * k) / n : 0, b = hi ? (f.len * (k + 1)) / n : f.len; g.use(k % 3 === 1 ? GL.lobby : GL.clear); sheet(g, f, rect(a, 0, b, Y0)); if (hi) wall(g, f, a, 0, a + 0.09, Y0, [], L.frameDark, 0.05); } }
  if (hi) { const f = Face.from(...g0[0]!, ...g0[1]!); for (const u of [3, 7.6]) doors(g, f, u, u + 2.4, 2.5, 2, { frame: L.alu, glass: GL.lobby, pull: L.steelWhite, d: 0.09 }); }
  curtain(g.use(PANEL), [-40.3, -29.2, -39.5, -27.6], 0, Y0);
}

/** The slanting houses on the roof, one towards every tip. */
function penthouse(g: Geo, t: number): void {
  const m = (R: number, l: number): V2 => { const [x, z] = tip(R, l), c = Math.cos(t), s = Math.sin(t); return [x * c + z * s, -x * s + z * c]; }, a = [m(12.9, 8.1), m(18.6, 11.3), m(25.6, 7.3)], b = [m(12.9, -8.1), m(18.6, -11.3), m(25.6, -7.3)], y = TOP - 0.7, p = (q: V2, h: number): V3 => [q[0], h, q[1]], T = 66;
  g.use(ROB.concrete).quad(p(a[2]!, y), p(b[2]!, y), p(b[1]!, T), p(a[1]!, T)).quad(p(a[1]!, T), p(b[1]!, T), p(b[0]!, T), p(a[0]!, T)).quad(p(b[0]!, y), p(a[0]!, y), p(a[0]!, T), p(b[0]!, T));
  g.quad(p(a[0]!, y), p(a[1]!, y), p(a[1]!, T), p(a[0]!, T)).face3(p(a[1]!, y), p(a[2]!, y), p(a[1]!, T)).quad(p(b[1]!, y), p(b[0]!, y), p(b[0]!, T), p(b[1]!, T)).face3(p(b[2]!, y), p(b[1]!, y), p(b[1]!, T));
}

function model(hi: boolean): { geo: Geo; one?: Geo; lines?: Geo; panes?: Geo } {
  const g = new Geo(), s = new Geo(), one = hi ? new Geo() : undefined, lines = hi ? new Geo() : undefined; side(s, hi, one); for (const t of TURNS) g.append(s, m4.rotY(t) as M4);
  const roof = round(ROOF_SIDE); sweep(g.use(ROB.concrete), roof, true, [[0, BEAM], [0, TOP], [-0.5, TOP], [-0.5, TOP - 0.7]]); g.use(M.concreteDark).cap(ringOffset(roof, -0.5), TOP - 0.7); g.use(ROB.soffit).cap(roof, BEAM, false); if (lines) seams(lines, [...roof, roof[0]!, roof[1]!], BEAM, TOP);
  for (const t of TURNS) penthouse(g, t);
  const panes = hi ? new Geo() : undefined; fisher(g, hi, lines); bissell(g, hi, lines); for (const r of LINKS) link(g, hi, r, lines); common(g, hi, panes);
  return { geo: g, one, lines, panes };
}

const solids = (): number[][] => { const at = (r: number[]): number[] => shift(r, X, Z), core = round([[-42.7, 28.7], [-36.2, 28.7], [-34.6, 31.4], [-19.8, 31.4], [-19.8, 36.2], [-13.5, 36.2], [-13.5, 31.4], [13.5, 31.4], [13.5, 36.2], [19.8, 36.2], [19.8, 31.4], [34.6, 31.4], [36.2, 28.7], [42.7, 28.7]]); return [core, FISHER_BASE, TOWER, ringOffset(BISSELL, -1.2), ...LINKS, ccw([-39.5, -27.6, -52.6, -31, -54.3, -28.5, -54.8, 32.2, -53.2, 34.8, -43.6, 35.4, -31.6, 32, -30.7, 17.6, -30.4, -19.4])].map((r) => at(ccw(r))); };

export const robarts: LandmarkDef = {
  id: 'robarts', name: 'Robarts Library', blurb: 'The main library of the university, poured in concrete in 1973 and called Fort Book. Rare books lie in the wing with the tower.',
  x: X, z: Z, yaw: 0, clear: [shift(ccw([-62, -36, -40, -34, 10, -60, 10, -72, 24, -80, 31, -81, 56, -66, 56, 70, 10, 70, -20, 45, -62, 42]), X, Z)],
  view: lookFrom(X - 66, Z + 106, X - 14, Z + 20),
  build(): LandmarkBuild {
    const { geo, one, lines, panes } = model(true), far = model(false).geo, pieces: Piece[] = [{ id: 'robarts-seams', lods: [one!], maxDist: 260, at: TURNS.map((t) => [0, 0, 0, t] as const) }, { id: 'robarts-wing-seams', lods: [lines!], maxDist: 220, at: [[0, 0, 0, 0]] }];
    return { geo, far, pieces, panes, solid: solids(), lights: [{ pos: [-44, 4.2, -31.5], color: [1, 0.86, 0.68], intensity: 26, range: 14 }] };
  },
};
