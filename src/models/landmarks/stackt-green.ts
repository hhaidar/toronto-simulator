/**
 * STACKT market, what grows there: cards cut out of the leaf pictures that every tub and hanging basket of the city uses (models/trees/atlas.ts), in the quieter greens of herbs, box and fern.
 */
import { Geo, v3, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { cellSize, cellUV, type CellName } from '../trees/atlas.ts';
import type { Face } from './kit.ts';

const leaves = (id: string, color: [number, number, number], o: object = {}): number => defineMaterial(`lm.st.green.${id}`, { color, rough: 0.85, atlas: 'leaves', translucent: 0.35, ...o });
/** Outside: box and herbs, the yellower fern of the hanging garden, sage. Inside nothing moves and no snow falls. */
export const GREEN = { box: leaves('box', [0.82, 0.7, 0.8], { wind: 0.02 }), fern: leaves('fern', [0.8, 0.66, 0.6], { wind: 0.02 }), sage: leaves('sage', [0.86, 0.74, 0.96], { wind: 0.02 }), room: leaves('room', [1, 0.88, 0.86], { noSnow: true }), /** up in the dark under a roof */ vine: leaves('vine', [0.62, 0.62, 0.58], { noSnow: true }), /** duller, for a second kind among them */ sill: leaves('sill', [1.05, 0.92, 1], { noSnow: true }) } as const;

/** Turns what looks straight up a little to the side it stands on: leaves catch snow in places, not as one white sheet. */
function aslant(n: V3, d: V3, side: V3): V3 { const top = 0.34; if (n[1] <= top) return n; const f = v3.cross(d, side), l = Math.hypot(n[0], n[2]) || 1, q = Math.hypot(f[0], f[2]) || 1, x = (0.55 * n[0]) / l + (0.85 * f[0]) / q, z = (0.55 * n[2]) / l + (0.85 * f[2]) / q, k = Math.sqrt(1 - top * top) / (Math.hypot(x, z) || 1); return [x * k, top, z * k]; } // (with the way the card faces in it, or both edges would cancel out in the middle)
/** One card from its foot along `d`, `w` wide; lit as part of something round about `c`. */
function card(g: Geo, cell: CellName, foot: V3, d: V3, side: V3, w: number, c: V3, hang = false): void {
  const [cw, ch] = cellSize(cell), h = (w * ch) / cw, [u0, vt, u1, vb] = cellUV(cell), a = hang ? vt : vb, b = hang ? vb : vt, at = (t: number, e: number): V3 => [foot[0] + d[0] * t + side[0] * e, foot[1] + d[1] * t + side[1] * e, foot[2] + d[2] * t + side[2] * e];
  const q = ([[0, -w / 2, u0, a], [0, w / 2, u1, a], [h, w / 2, u1, b], [h, -w / 2, u0, b]] as const).map(([t, e, u, v]) => { const p = at(t, e); return g.v(p, aslant(v3.norm([p[0] - c[0], p[1] - c[1] + 0.35 * w, p[2] - c[2]]), d, side), u, v); }); g.tri(q[0]!, q[1]!, q[2]!); g.tri(q[0]!, q[2]!, q[3]!);
}
/** Crossing upright cards on one foot, leaning outwards by `lean`. */
export function clump(g: Geo, m: number, cell: CellName, x: number, y: number, z: number, w: number, n = 3, yaw = 0, lean = 0.12): void {
  g.use(m); for (let i = 0; i < n; i++) { const a = yaw + (i * Math.PI) / n, l = lean * (i % 2 ? 1 : -1), s: V3 = [Math.cos(a), 0, Math.sin(a)]; card(g, cell, [x, y, z], v3.norm([-s[2] * l, 1, s[0] * l]), s, w, [x, y - 0.1 * w, z]); }
}
/** What fills a tub of radius r: something tall in the middle, lower things round it, vines over the rim. */
export function tub(g: Geo, y: number, r: number, tall: CellName, k: number, low = 7): void {
  clump(g, GREEN.box, tall, 0, y, 0, r * (tall === 'grass' ? 2.7 : 2.2), 4, k, 0.16); if (tall !== 'boxwood') clump(g, GREEN.box, 'boxwood', 0.02, y, 0.03, r * 1.7, 3, k + 0.5, 0.2);
  for (let i = 0; i < low; i++) { const a = (i / low) * 6.2832 + k, q = r * 0.74; clump(g, i % 3 === 1 ? GREEN.sage : GREEN.box, i % 3 === 2 ? 'grass' : 'boxwood', Math.cos(a) * q, y - 0.02, Math.sin(a) * q, r * (i % 3 === 2 ? 1.1 : 1.25), 2, a + 1.1, 0.3); }
  g.use(GREEN.box); for (let i = 0; i < 4; i++) { const a = i * 1.571 + k * 1.3, o: V3 = [Math.cos(a), 0, Math.sin(a)]; card(g, 'trailing', [o[0] * (r + 0.035), y + 0.05, o[2] * (r + 0.035)], v3.norm([o[0] * 0.06, -1, o[2] * 0.06]), [-o[2], 0, o[0]], r * 0.95, [0, y, 0], true); }
}
/** A tuft on a wall: cards that come out of one point, spread and hang a little. */
export function wallTuft(g: Geo, f: Face, u: number, v: number, w: number, k: number, n = 3): void {
  const o = f.p(u, v, 0.02), P = f.p(u, v - w * 0.2, -w * 0.6), kinds = ['boxwood', 'trailing', 'boxwood', 'grass'] as const, X = v3.norm(v3.sub(f.p(u + 1, v, 0), f.p(u, v, 0))), N = v3.norm(v3.sub(f.p(u, v, 1), f.p(u, v, 0))); g.use(k % 5 < 3 ? GREEN.fern : k % 5 === 3 ? GREEN.box : GREEN.sage);
  for (let i = 0; i < n; i++) { const a = k * 2.4 + (i * 6.2832) / n, s = Math.cos(a) * 0.75, t = Math.sin(a) * 0.55 - 0.2, d = v3.norm([X[0] * s + N[0] * 0.72, t, X[2] * s + N[2] * 0.72]), side = v3.norm(v3.cross(d, [X[0] * Math.sin(a) + N[0] * 0.3, Math.cos(a) + 0.1, X[2] * Math.sin(a) + N[2] * 0.3])), c = kinds[(k + i) % 4]!; card(g, c, o, d, side, w * (c === 'trailing' ? 0.8 : 1), P, c === 'trailing'); }
}
/** Vines along a beam that runs from z0 to z1: a ragged roll of box all round it, and out of that what hangs, to different depths and without gaps. */
export function swag(g: Geo, x: number, y: number, z0: number, z1: number, k: number): void {
  const r = (i: number): number => { const v = Math.sin(i * 57.31 + k * 13.7) * 9127.31; return v - Math.floor(v); }, n = Math.round((z1 - z0) / 0.33); g.use(GREEN.vine);
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * ((z1 - z0) / n), mid: V3 = [x, y, z];
    for (const s of [-1, 1]) { const a = (r(i * 5 + s) - 0.5) * 1.1, w = 0.3 + 0.34 * r(i * 3 + s) ** 1.8; card(g, 'trailing', [x + s * 0.05, y - 0.02, z + 0.1 * s], v3.norm([s * 0.14, -1, 0.3 * (r(i * 23 + s) - 0.5)]), [Math.sin(a), 0, Math.cos(a)], w, [x - s * 0.3, y + 0.1, z], true); }
    // the roll: cards that start on the beam and point all ways, those on its two sides stand before the upper ends of what hangs
    for (let j = 0; j < 4; j++) { const s = j % 2 ? 1 : -1, a = (j / 4 + 0.22 * r(i * 31 + j)) * 6.2832 + i * 0.9, d = v3.norm([s * (0.2 + 0.4 * r(i * 7 + j)), Math.sin(a) * 0.8, Math.cos(a)]); card(g, 'boxwood', [x + s * 0.09, y - d[1] * 0.08, z - d[2] * 0.08], d, v3.norm(v3.cross(d, [1, 0.3 * s, 0.2])), 0.27 + 0.14 * r(i * 17 + j), mid); }
  }
}
