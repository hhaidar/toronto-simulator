/**
 * Pratt Building, 6 King's College Road: four storeys of brown brick with bands of windows that run round the corner to the road, and a strip of mirroring glass over the door. North and
 * east side after a photograph of February 2008, outline and height after the map and the City's survey; the other sides are plain, as nobody showed them to us.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, clean, lerp, lookFrom, rect, reveal, sheet, slab } from './kit.ts';
import { hash } from './masonry.ts';
import { GL, L, litGlass } from './mats.ts';
import type { LandmarkDef } from './types.ts';
import { arcs, strip } from './uoft-brick.ts';
import { lights, row, type Skin } from './uoft-walls.ts';

const OX = -334, OZ = 957, m = defineMaterial, at = (p: readonly number[]): number[] => p.map((v, i) => v - (i % 2 ? OZ : OX)), F = (a: number, b: number, c: number, d: number): Face => Face.from(a - OX, b - OZ, c - OX, d - OZ);
const C = { brick: m('lm.pr.brick', { color: [0.41, 0.355, 0.315], rough: 0.9, tex: 'brick_buff' }), sill: m('lm.pr.sill', { color: [0.55, 0.5, 0.44], rough: 0.85, tex: 'concrete' }), metal: m('lm.pr.metal', { color: [0.34, 0.31, 0.29], rough: 0.5, metal: 0.4 }), roof: m('lm.pr.roof', { color: [0.4, 0.395, 0.38], rough: 0.95, tex: 'concrete' }) };
const S: Skin = { wall: C.brick, frame: L.frameDark, trim: C.sill, deep: 0.3, thick: 0.07 }, H = 18.65, V = [5.2, 9.55, 13.9], TALL = 2.1, R = 7.2, E = -317.5, N = 947.9;

/** The corner: a quarter of a circle, bands of glass in it, the frame a little back. */
function corner(g: Geo, hi: boolean): void {
  const n = hi ? 12 : 4, P = at(arcs(E - R, N + R, R, 0, 90, n)), I = at(arcs(E - R, N + R, R - 0.3, 0, 90, n)), wall = new Geo().use(C.brick); let y = 0; for (const v of [...V, H]) { strip(wall, P, y, P, v); y = v + TALL; } g.append(wall.smooth(30));
  for (const v of V) { g.use(C.sill); strip(g, P, v, I, v); g.use(C.brick); strip(g, I, v + TALL, P, v + TALL); for (let i = 0; i < n; i++) { const f = Face.from(I[i * 2]!, I[i * 2 + 1]!, I[i * 2 + 2]!, I[i * 2 + 3]!); g.use(litGlass(hash(Math.floor((i * 3) / n), v))); sheet(g, f, rect(0, v, f.len, v + TALL)); if (hi && i % 3 === 0) { g.use(L.frameDark); slab(g, f, 0, v, 0.08, v + TALL, 0, 0.08, 'tb'); } } if (hi) { g.use(C.sill); for (let i = 0; i < n; i++) { const f = Face.from(P[i * 2]!, P[i * 2 + 1]!, P[i * 2 + 2]!, P[i * 2 + 3]!); slab(g, f, 0, v - 0.16, f.len, v, 0, 0.05, 'lr'); } } }
  const seg = (i: number): Face => Face.from(P[i * 2]!, P[i * 2 + 1]!, P[i * 2 + 2]!, P[i * 2 + 3]!), first = seg(0), last = seg(n - 1); g.use(L.frameDark); for (const v of V) { slab(g, first, 0, v, 0.12, v + TALL, -0.31, 0.012, 'tb'); slab(g, last, last.len - 0.12, v, last.len, v + TALL, -0.31, 0.012, 'tb'); }
  g.use(C.metal); for (let i = 0; i < n; i++) { const f = seg(i); slab(g, f, 0, H, f.len, H + 0.14, -0.4, 0.06, 'lr'); }
}

function build(hi: boolean): Geo {
  const g = new Geo(); corner(g, hi);
  // the road's side south of the corner: three windows a floor; the north side: the end of the bands, the strip of glass with the door, then bands again
  { const f = F(E, 970.4, E, N + R), n = 5; lights(g, hi, f, rect(0, 0, f.len, H), V.flatMap((v) => row(1.2, f.len - 0.6, n, { w: 1.5, v, t: v + TALL, nx: 2 })), S); g.use(C.metal); slab(g, f, 0, H, f.len, H + 0.14, -0.4, 0.06, 'r'); }
  const f = F(E - R, N, -350.3, N), a = 3.6, b = a + 5, top = V[2]! + TALL, hole = rect(a, 0.16, b, top), h2 = 3.9; lights(g, hi, f, rect(0, 0, f.len, H), [...V.map((v) => ({ u: 1.35, w: 2.7, v, t: v + TALL, nx: 2 })), ...V.flatMap((v) => row(b + 1.6, f.len - 0.6, 3, { w: 3.6, v, t: v + TALL, nx: 3 })), ...row(b + 1.6, f.len - 0.6, 3, { w: 1.6, v: 1.1, t: 2.9, nx: 1 })], S, [hole]);
  { const q = f.sub(a, b, 0, hi ? -0.35 : 0.03), k = 4, rows = 8; for (let r = 0; r < rows; r++) for (let c = 0; c < k; c++) { const v0 = r === 0 ? 0.16 : lerp(h2, top, (r - 1) / (rows - 1)), v1 = r === 0 ? 3 : lerp(h2, top, r / (rows - 1)); g.use(r === 0 ? GL.lobby : litGlass(hash(r, c) * 0.5 + 0.3)); g.quad(q.p((c * q.len) / k, v0), q.p(((c + 1) * q.len) / k, v0), q.p(((c + 1) * q.len) / k, v1), q.p((c * q.len) / k, v1)); }
    g.use(L.frameDark); slab(g, q, 0, 3, q.len, h2, 0, hi ? 1.5 : 0.1, ''); if (hi) { for (let c = 0; c <= k; c++) slab(g, q, Math.min(q.len - 0.08, Math.max(0, (c * q.len) / k - 0.04)), 0.16, Math.min(q.len, Math.max(0.08, (c * q.len) / k + 0.04)), top, 0, 0.1, 'tb'); for (let r = 1; r < rows - 1; r++) { const v = lerp(h2, top, r / (rows - 1)); slab(g, q, 0, v - 0.035, q.len, v + 0.035, 0, 0.09, 'lr'); } g.use(C.brick); reveal(g, f, hole, 0, -0.35); } }
  g.use(C.metal); slab(g, f, 0, H, f.len, H + 0.14, -0.4, 0.06, 'l');
  // the wing behind and the plain sides
  for (const [q, n] of [[F(-350.3, N, -350.2, 941.5), 1], [F(-350.2, 941.5, -370.5, 941.4), 4], [F(-370.5, 941.4, -370.9, 967.6), 5], [F(-350.6, 965.8, -333.9, 965.8), 3], [F(-370.9, 967.6, -350.6, 969.9), 4], [F(-333.9, 970.2, E, 970.4), 3]] as const) { lights(g, hi, q, rect(0, 0, q.len, H), [1.1, ...V].flatMap((v) => row(0.6, q.len - 0.6, n, { w: 2.6, v, t: v + (v < 2 ? 1.8 : TALL), nx: 2 })), S); g.use(C.metal); slab(g, q, 0, H, q.len, H + 0.14, -0.4, 0.06, ''); }
  g.use(C.brick); for (const q of [F(-350.6, 969.9, -350.6, 965.8), F(-333.9, 965.8, -333.9, 970.2)]) sheet(g, q, rect(0, 0, q.len, H)); g.use(C.roof); const y = H + 0.02; g.cap(at([...arcs(E - R, N + R, R, 0, 90, hi ? 12 : 4), -350.3, N, -350.3, 965.8, E, 965.8]), y); g.cap(at([-370.5, 941.4, -370.9, 967.6, -350.4, 969.9, -350.4, 941.5]), y); g.cap(at([-333.9, 965.8, -333.9, 970.2, E, 970.4, E, 965.8]), y);
  g.use(C.metal); { const [x0, z0, x1, z1] = at([-364, 947, -340, 960]) as [number, number, number, number]; g.box((x0 + x1) / 2, H + 1.5, (z0 + z1) / 2, x1 - x0, 3, z1 - z0, 'y'); }
  return clean(g);
}

export const pratt: LandmarkDef = {
  id: 'uoft-pratt', name: 'Pratt Building', blurb: 'Computers and electronics, behind brown brick with a round corner.', x: OX, z: OZ, yaw: 0,
  clear: [[-371.5, 940.6, -371.5, 971, -317, 971.2, -317, 947.2, -349.8, 947.2, -349.8, 940.6]], view: lookFrom(-300, 925, -330, 950),
  build: () => ({ geo: build(true), far: build(false), solid: [[...arcs(E - R, N + R, R, 0, 90, 5), -350.3, N, -350.3, 965.8, E, 965.8], [-370.5, 941.4, -370.9, 967.6, -350.4, 969.9, -350.4, 941.5], [-333.9, 965.8, -333.9, 970.2, E, 970.4, E, 965.8]] }),
};
