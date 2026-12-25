/**
 * First Baptist Church at Huron and D'Arcy Streets, the oldest Black congregation of the city, in its building of 1955: red brick under steep brown roofs, a gable with a tall window of five
 * lancets, a flat-roofed porch with a pointed stone doorway beside it and a second gabled wing behind. Outline and levels follow OpenStreetMap and the City's survey of 2026, the south-west
 * corner a photograph on the congregation's own page; the east and north sides and the front of the rear wing are a guess (docs/credits/churches-west.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { CH, coping, door, pierced, slope, win, type Dress, type Win } from './church-kit.ts';
import { Face, clean, lookFrom, rect, ringRect, sheet, slab, text } from './kit.ts';
import type { LandmarkDef, Piece } from './types.ts';

const OX = -947, OZ = -1167, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
const RED = CH.red, T: Dress = { wall: RED, trim: CH.stone, roof: CH.plum, metal: CH.lead };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 1.1, label: 0, bars: 2, depth: 0.18, ...o });
/** Window with straight head and white frame, in pairs of panes. */
function sash(g: Geo, hi: boolean, f: Face, c: number, w: number, v0: number, v1: number): void { g.use(CH.blue); sheet(g, f, rect(c - w / 2, v0, c + w / 2, v1), [], 0.015); if (!hi) return; g.use(CH.stone); slab(g, f, c - w / 2 - 0.08, v0 - 0.14, c + w / 2 + 0.08, v0, 0, 0.09); for (const u of [c - w / 2, c, c + w / 2]) slab(g, f, u - 0.035, v0, u + 0.035, v1, 0, 0.05, 'b'); for (const v of [v0 + 0.03, (v0 + v1) / 2, v1 - 0.03]) slab(g, f, c - w / 2, v - 0.03, c + w / 2, v + 0.03, 0, 0.045, 'lr'); }

const X0 = -950.5, X1 = -938.8, ZS = -1154.5, ZN = -1175.6, E = 4.9, R = 11, XM = (X0 + X1) / 2, WX0 = -955, WZ0 = -1180.2, WZ1 = -1167.9, WM = (WZ0 + WZ1) / 2;
const BOARD = [F(-958.6, -1153.6, -957.4, -1151.6), F(-957.4, -1151.6, -958.6, -1153.6)];
function letters(): Geo { const g = new Geo(), o = { center: true, face: CH.iron, weight: 0.17, d: 0.092, depth: 0 }; for (const f of BOARD) { const m = f.len / 2; text(g, f, 'FIRST BAPTIST', m, 1.97, 0.16, o); text(g, f, 'CHURCH', m, 1.72, 0.16, o); text(g, f, 'SUNDAY 12 NOON', m, 1.2, 0.13, { ...o, face: M.lampWarm }); } return clean(g); }
const LETTERS = (): Piece => ({ id: 'first-baptist-letters', lods: [letters()], maxDist: 60, at: [[0, 0, 0, 0]] });

function build(hi: boolean): Geo {
  const g = new Geo(), d = 0.35, gable = (L: number): V2[] => [[0, 0], [L, 0], [L, E], [L / 2, R], [0, E]], k = (R - E) / ((X1 - X0) / 2);
  // the south gable: five lancets under one arch, a small one on either side
  const s = F(X0, ZS, X1, ZS), m = s.len / 2; pierced(g, s, hi, T, gable(s.len), [win(m, 2.7, 3.5, 6, { lights: 5, k: 1, head: 'none', label: 0.22, bars: 3, depth: 0.3 }), light(m - 3.35, 0.62, 3.25, 4.6), light(m + 3.35, 0.62, 3.25, 4.6)]); for (const u of [m - 3.2, m, m + 3.2]) sash(g, hi, s, u, 1.3, 0.55, 1.65);
  const verge = (f: Face): void => { const L = f.len; coping(g, f, -d, E - d * k + 0.05, L / 2, R + 0.12, L + d, CH.stone, { w: 0.3, t: 0.22, d: 0.2, caps: false }); }; verge(s);
  // long walls
  const w = F(X0, WZ1, X0, ZS), e = F(X1, ZS, X1, ZN); for (const f of [w, e]) { const n = Math.floor(f.len / 3.4), us = Array.from({ length: n }, (_, i) => ((i + 0.5) * f.len) / n); pierced(g, f, hi, T, rect(0, 0, f.len, E), us.filter((u) => f !== w || u < f.len - 5).map((u) => light(u, 0.7, 2.5, 3.9))); for (const u of us) if (f !== w || u < f.len - 5) sash(g, hi, f, u, 1.1, 0.55, 1.5); }
  slope(g, hi, P(X0 - d, E - d * k, WZ1 - 6), P(X0 - d, E - d * k, ZS + 0.1), P(XM, R, ZS + 0.1), P(XM, R, WZ1 - 6), CH.plum, { gutter: CH.lead }); slope(g, hi, P(X1 + d, E - d * k, ZS + 0.1), P(X1 + d, E - d * k, WM), P(XM, R, WM), P(XM, R, ZS + 0.1), CH.plum, { gutter: CH.lead });
  // rear wing across, gables to Huron Street and to the yard
  const a = F(WX0, WZ0, WX0, WZ1), b = F(X1, WZ1, X1, WZ0), n = F(X1, WZ0, WX0, WZ0), q = F(WX0, WZ1, X0, WZ1); pierced(g, a, hi, T, gable(a.len), [door(a.len / 2, 1.3, 2.3, { sill: 0.5, orders: 0, head: 'glass', door: CH.oak, label: 0.2 }), light(a.len / 2, 0.8, 6, 7.2)]); verge(a); for (const u of [2.4, a.len - 2.4]) { sash(g, hi, a, u, 1.3, 0.55, 1.65); sash(g, hi, a, u, 1.3, 2.9, 4.2); } g.use(RED); sheet(g, b, gable(b.len)); verge(b); sheet(g.use(RED), n, rect(0, 0, n.len, E)); for (let u = 2; u < n.len - 1; u += 3) { sash(g, hi, n, u, 1.3, 0.55, 1.65); sash(g, hi, n, u, 1.3, 2.9, 4.2); } sheet(g.use(RED), q, rect(0, 0, q.len, E)); sash(g, hi, q, q.len / 2, 1.4, 2.9, 4.2); sash(g, hi, q, q.len / 2, 1.4, 0.55, 1.65);
  const kw = (R - E) / ((WZ1 - WZ0) / 2); slope(g, hi, P(WX0 - 0.1, E - d * kw, WZ1 + d), P(X1 + 0.1, E - d * kw, WZ1 + d), P(X1 + 0.1, R, WM), P(WX0 - 0.1, R, WM), CH.plum); slope(g, hi, P(X1 + 0.1, E - d * kw, WZ0 - d), P(WX0 - 0.1, E - d * kw, WZ0 - d), P(WX0 - 0.1, R, WM), P(X1 + 0.1, R, WM), CH.plum, { gutter: CH.lead });
  // porch with the doorway to the street
  const px = -955.1, pz0 = -1159, pz1 = -1154.9, H = 5.7; for (const f of Face.ring(RR(px, pz0, X0 + 1.5, pz1))) { const o = f.nx < -0.5; pierced(g, f, hi, T, rect(0, 0, f.len, H), o ? [door(f.len / 2, 1.75, 2.75, { sill: 0.45, orders: 1, head: 'glass', door: CH.oak, label: 0.3, tread: 0 })] : []); g.use(CH.stone); slab(g, f, -0.08, H - 0.2, f.len + 0.08, H + 0.1, -0.3, 0.08); if (hi) sheet(g, f.back(-0.3), rect(0.3, H, f.len - 0.3, H + 0.1)); if (hi && f.nz > 0.5) { g.use(CH.plum); slab(g, f, f.len - 0.9, 3.4, f.len - 0.75, 3.55, 0, 0.1); } } g.use(CH.lead); g.cap(RR(px, pz0, X0 + 1.5, pz1), H); g.use(CH.stone); g.extrude(RR(px - 1.9, pz0 + 0.3, px, pz1 - 0.3), 0, 0.45, { bottom: false }); g.extrude(RR(px - 2.25, pz0 + 0.6, px - 1.9, pz1 - 0.6), 0, 0.28, { bottom: false });
  // lawn, path to the door, notice board
  if (hi) { g.use(M.grass); for (const r of [RR(-961.8, -1154.9, -955.1, -1147.6), RR(-955.1, -1154.5, -938.8, -1147.6), RR(-961.8, -1167.9, -955.1, -1158.8), RR(-955.1, -1167.9, X0, -1159), RR(-961.8, WZ0, WX0, -1175), RR(-961.8, -1173.1, WX0, -1167.9)]) g.cap(r, 0.17); const B = BOARD[0]!, L = B.len; g.use(CH.lead); for (const u of [0.3, L - 0.3]) slab(g, B, u - 0.04, 0.1, u + 0.04, 0.9, -0.04, 0.04); slab(g, B, 0, 0.9, L, 2.3, -0.07, 0.07, ''); for (const f of BOARD) { g.use(CH.dark); sheet(g, f, rect(0.08, 0.98, L - 0.08, 1.55), [], 0.08); g.use(CH.stone); sheet(g, f, rect(0.08, 1.62, L - 0.08, 2.22), [], 0.08); } }
  return clean(g);
}

export const firstBaptist: LandmarkDef = {
  id: 'first-baptist', name: 'First Baptist Church', blurb: 'People who had escaped slavery founded this congregation in 1826. It is the oldest Black institution in Toronto and moved to Huron Street in 1955.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-955.5, -1180.6, -938, -1154)], view: lookFrom(-968, -1141, -950, -1156),
  build() { return { geo: build(true), far: build(false), pieces: [LETTERS()], solid: [RR(X0, ZN, X1, ZS), RR(WX0, WZ0, X1, WZ1), RR(-955.1, -1159, X0, -1154.9)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) }; },
};
